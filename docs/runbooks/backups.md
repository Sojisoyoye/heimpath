# Production database and uploads backups

The `Production database backup` workflow (`.github/workflows/backup-production.yml`)
backs up the production database and the uploaded files (the `app-uploads`
Docker volume: documents and avatars, mounted at `/app/backend/uploads`). Until go-live it only runs when started by
hand (Actions → Production database backup → Run workflow). At go-live, turn on
the nightly run by adding the `schedule` block shown in the comment at the top
of the workflow file.

## What each run does

1. Dumps the prod database on the VPS with `pg_dump -Fc`, and packs the
   `app-uploads` volume (mounted read-only) into
   `heimpath-prod-<run-id>.uploads.tar.gz`. Both are read-only, and the app
   keeps running. Both go to `/opt/heimpath/backups/`, which keeps the last
   7 days.
2. Copies both to the GitHub runner, restores the dump into a throwaway
   Postgres 16 and unpacks the tarball. The run fails if the restored
   database is empty or has no Alembic revision, if the tarball is corrupt,
   or if the database lists documents but the tarball holds no files. So
   every backup is also a tested restore.
3. Encrypts both (gpg, AES-256) and uploads them to S3-compatible storage
   off the server, under `heimpath-prod/`, as
   `heimpath-prod-<timestamp>.dump.gpg` and
   `heimpath-prod-<timestamp>.uploads.tar.gz.gpg`. Copies older than
   `BACKUP_RETENTION_DAYS` (default 30) are deleted, the same for both.

The database and the files belong together: a document row points at its
file. Restore the pair with the same timestamp.

A failed run shows red in Actions. Once the nightly run is on, GitHub emails
the repository owner about failed scheduled runs.

## One-time setup

1. Create a bucket. Cloudflare R2 is free up to 10 GB; Backblaze B2 also works.
   Then create an access key that can read and write only that bucket.
   - **R2:** Cloudflare dashboard → R2 → Create bucket, e.g.
     `heimpath-backups`. Then R2 → Manage API tokens → Create API token,
     with permission "Object Read & Write" for that bucket only. Note the
     Access Key ID, the Secret Access Key and the S3 endpoint
     `https://<account-id>.r2.cloudflarestorage.com`.
2. In GitHub, go to Settings → Secrets and variables → Actions:
   - variables: `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, plus optional
     `BACKUP_S3_REGION` (default `auto`, right for R2; B2 needs its region, e.g.
     `eu-central-003`) and `BACKUP_RETENTION_DAYS`;
   - secrets: `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY`,
     `BACKUP_ENCRYPTION_PASSPHRASE`. Use a long random passphrase, and keep a
     copy in a password manager. **Without it the backups cannot be
     decrypted.**
3. Run the workflow by hand once and check that the upload step lists the two
   new files.

## Restoring

Only restore into production after a deliberate decision. First take a fresh
dump of the current state: run the workflow by hand. Then:

1. Get the dump and the uploads tarball (same run or timestamp).
   - **From the server** (last 7 days):
     `/opt/heimpath/backups/heimpath-prod-<run-id>.dump` and
     `/opt/heimpath/backups/heimpath-prod-<run-id>.uploads.tar.gz`.
   - **From the bucket:** download the files with the bucket's web UI, or with
     `aws --endpoint-url "$BACKUP_S3_ENDPOINT" s3 cp s3://<bucket>/heimpath-prod/<file>.dump.gpg .`
     (and the same for `<file>.uploads.tar.gz.gpg`). Then decrypt them:
     `gpg --pinentry-mode loopback -d -o restore.dump <file>.dump.gpg` and
     `gpg --pinentry-mode loopback -d -o uploads.tar.gz <file>.uploads.tar.gz.gpg`.
     gpg asks for the passphrase.
2. Rehearse in a scratch database first:
   ```sh
   createdb -h <host> -U <superuser> heimpath_restore_check
   pg_restore -h <host> -U <superuser> -d heimpath_restore_check --no-owner --no-privileges restore.dump
   ```
3. To replace production:
   - Stop the prod backend, worker and beat containers
     (`docker compose -f docker-compose.prod.yml stop backend celery-worker celery-beat`).
   - Restore into a new database.
   - Point `POSTGRES_DB` in `/opt/heimpath/.env` at it, or rename the
     databases.
   - Start the containers again.

   Back up `/opt/heimpath/.env` before editing it.
4. To restore the uploaded files (with the backend, worker and beat still
   stopped), unpack the tarball into the volume. This replaces its contents,
   so keep the current files first. With `uploads.tar.gz` in `/opt/heimpath`:
   ```sh
   cd /opt/heimpath
   # Keep the current files
   docker run --rm -v heimpath_app-uploads:/uploads:ro -v "$PWD/backups:/backups" alpine:3.20 \
     tar -C /uploads -czf /backups/uploads-before-restore.tar.gz .
   # Replace them with the backup
   docker run --rm -v heimpath_app-uploads:/uploads -v "$PWD:/restore:ro" alpine:3.20 \
     sh -c 'find /uploads -mindepth 1 -delete && tar -C /uploads -xzf /restore/uploads.tar.gz'
   ```
   The volume name is the compose project (`heimpath`, from the directory
   name) plus `_app-uploads`; check it with `docker volume ls | grep uploads`.
   Then start the containers again.
