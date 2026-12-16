# Database migrations

Production and staging each have their own database in the host's
Postgres 16 on the Hetzner VPS (`heimpath` and `heimpath_staging`, see
`infra/DEPLOYMENT.md`). Alembic migrations live in
`backend/app/alembic/versions/`.

## How migrations run

Nobody runs migrations by hand. Every deploy (`.github/workflows/deploy.yml`)
runs the `prestart` service (`prestart-staging` for staging) with the new
backend image before it starts the new containers. `prestart` runs
`backend/scripts/prestart.sh`: wait for the database, `alembic upgrade head`,
then create the initial data. If a migration fails, the deploy stops and the
old containers keep running.

So for a short while the **old** code runs against the **new** schema, and
after an image rollback it can stay that way. Every migration must therefore
work with the release before it. See "Migration policy" in
[rollback.md](rollback.md#migration-policy-expand-then-contract).

## Before merging a migration

- Its `down_revision` is the current head (`alembic heads` shows one head).
- It is backward compatible with the running release (expand only), or it is
  the contract step of an earlier change that production no longer reads.
- `downgrade()` reverses it, or says in its docstring why it cannot (a data
  rewrite that loses information) and that recovery is a backup restore.
- Upgrade, downgrade and upgrade again work on a local database:
  `alembic upgrade head && alembic downgrade -1 && alembic upgrade head`.
- It ran on staging (every merge to `main` deploys staging first) before
  production is approved.

## Checking the state on the server

```bash
ssh deploy@<VPS_HOST>
cd /opt/heimpath
export BACKEND_IMAGE_TAG=$(cat .last-prod-deployed-tag)

# Revision the production database is at, and the head the image knows
docker compose -f docker-compose.prod.yml run --rm --no-deps prestart alembic current
docker compose -f docker-compose.prod.yml run --rm --no-deps prestart alembic heads
```

For staging use `.last-deployed-tag`, add `-f docker-compose.staging.yml` and
use the `prestart-staging` service.

## Downgrading

Downgrading is rarely needed: after an expand-only migration, rolling the
image back is enough and the schema can stay ahead (see
[rollback.md](rollback.md)). Downgrade only when the new schema breaks the
old code and `downgrade()` is safe, as described in
[rollback.md](rollback.md#when-a-downgrade-is-safe).

1. Take a fresh backup: run the "Production database backup" workflow by hand
   and wait for it to pass ([backups.md](backups.md)).
2. Run the downgrade with the image that **contains** the migration (an older
   image does not know the revision):
   ```bash
   cd /opt/heimpath
   export BACKEND_IMAGE_TAG=<tag of the release that added the migration>
   docker compose -f docker-compose.prod.yml run --rm --no-deps prestart \
     alembic downgrade <revision to go back to>   # or -1 for one step
   docker compose -f docker-compose.prod.yml run --rm --no-deps prestart alembic current
   ```
3. Roll the backend image back as described in [rollback.md](rollback.md).
4. Revert the migration on `main`, so the next deploy does not apply it again.

## Data loss or corruption

Do not try to repair production data with a downgrade. Stop the backend,
worker and beat, and restore from the last good backup as described in
[backups.md](backups.md#restoring). Then revert the bad change on `main`
before the next deploy.
