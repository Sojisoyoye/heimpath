# Rolling back a release

What to do when a production release goes wrong. The backend (API, Celery
worker and beat) runs as Docker images on the Hetzner VPS
(`/opt/heimpath`, `docker-compose.prod.yml`); the frontend is on Vercel; the
database is the host's Postgres 16. Each part rolls back on its own, so
first decide which part is broken.

| Symptom | Do this |
|---|---|
| API errors, 5xx, worker failing after a deploy | [Backend image](#backend-roll-back-to-the-previous-image) |
| UI broken, API fine | [Frontend on Vercel](#frontend-promote-the-previous-vercel-deployment) |
| Release changed the API and the frontend together | Roll back both, backend first |
| New schema breaks the old code | [Migrations](#migrations), then the backend image |
| Data deleted or corrupted | [Restore from backup](#when-to-restore-from-backup-instead) |

After any rollback, revert the bad change on `main` (a revert PR), so the
next deploy does not bring it back. Every push to `main` deploys staging and
then waits for the production approval: do not approve a deploy that still
contains the bad change.

## Backend: roll back to the previous image

Every deploy builds `ghcr.io/sojisoyoye/heimpath/backend:<tag>`, where the
tag is the first 7 characters of the commit SHA. The prod deploy writes the
tag it deployed to `/opt/heimpath/.last-prod-deployed-tag` once the health
check passes (staging: `.last-deployed-tag`). If the health check fails, the
deploy already rolls back by itself to the tag in that file. This section is
for a release that passed the health check but is broken.

Note that `.last-prod-deployed-tag` holds the **current** tag, not the
previous one. Find the previous good tag first:

- Actions → Deploy → the last run whose production deploy was good: its
  commit SHA, first 7 characters; or
- `git log --oneline origin/main` for the commit before the bad one; or
- on the server, `docker images ghcr.io/sojisoyoye/heimpath/backend` (the
  weekly "Server disk cleanup" keeps only the tags in the tag files and the
  images in use, so an older tag may have to be pulled again).

Then, on the server:

```bash
ssh deploy@<VPS_HOST>
cd /opt/heimpath
export BACKEND_IMAGE_TAG=<previous good tag>

# Only if the image is no longer on the server. The GHCR package needs a
# login: a GitHub token with read:packages.
docker pull "ghcr.io/sojisoyoye/heimpath/backend:${BACKEND_IMAGE_TAG}"

# --no-deps skips prestart: the old image's `alembic upgrade head` fails
# when the database is at a revision the old code does not know.
docker compose -f docker-compose.prod.yml up -d --no-deps \
  backend celery-worker celery-beat

curl -sf http://localhost:8000/api/v1/utils/health-check/ && echo healthy
echo "${BACKEND_IMAGE_TAG}" > .last-prod-deployed-tag
```

Writing the tag file makes the next failed deploy roll back to this image,
and keeps the image through the disk cleanup.

Always set `BACKEND_IMAGE_TAG` before a `docker compose` command on the
server. Without it compose falls back to the `latest` tag, which the deploy
does not update.

The old code now runs against the current schema. That is fine after an
expand-only migration (see the policy below). If it is not, see
[Migrations](#migrations).

Staging works the same way with `.last-deployed-tag`, the services
`backend-staging celery-worker-staging celery-beat-staging`, both compose
files (`-f docker-compose.prod.yml -f docker-compose.staging.yml`) and port
8001.

Re-running an older Deploy run in Actions also deploys its commit again, but
it runs `prestart` with that commit's code. That only works when no
migration was added since, so prefer the manual steps above.

## Frontend: promote the previous Vercel deployment

The Deploy workflow builds the production frontend with `vercel deploy
--prod` into the production Vercel project (`VERCEL_PROJECT_ID_PROD`). Each
deployment keeps its own build settings (API URL, Sentry DSN, Umami), so an
older deployment can go live again unchanged.

1. Vercel dashboard → the production project → Deployments.
2. Find the last good production deployment (its commit and time).
3. Its menu → **Instant Rollback** (or **Promote to Production**). The
   domains switch within seconds; nothing is rebuilt.
4. Check heimpath.com.

While a rollback is active, Vercel does not move the production domains to
new production deployments by itself. After the fix is deployed, check the
Deployments page and promote the new deployment (or undo the rollback).

The CLI equivalent, with a token and the team scope:
`npx vercel rollback <deployment-url>` or `npx vercel promote <deployment-url>`.

If the release changed the API (new endpoints, renamed fields in
`frontend/src/client`), the old frontend may not work with the new backend
or the other way round: roll back both.

## Migrations

Migrations run in the backend `prestart` on every deploy, before the new
containers start ([migrations.md](migrations.md)). An image rollback does not
undo them.

### Migration policy: expand, then contract

The old code runs against the new schema during every deploy and after every
image rollback, so each migration must work with the release before it:

- **Expand** (fine in any release): add a table, add a nullable column or one
  with a server default, add an index, widen a column, backfill data in a way
  the old code can read.
- **Contract** (only in a later release, once production runs code that no
  longer uses the old shape): drop or rename a column or table, make a column
  `NOT NULL`, narrow a type. Example: the onboarding columns, dropped in
  `f1a2b3c4d5e6` only after production stopped reading them (#493).
- A rename is an expand (new column, write both, backfill), a release that
  reads the new one, and a contract that drops the old one.
- Data rewrites must be idempotent. If they lose information, say so in the
  migration and treat recovery as a backup restore.

With this policy, rolling back the image is enough and the schema can stay
ahead until the fix ships.

### When a downgrade is safe

Run `alembic downgrade` (steps in [migrations.md](migrations.md#downgrading))
only when all of these hold:

- the new schema really breaks the old code (otherwise leave it);
- `downgrade()` reverses the change and was tested (upgrade, downgrade,
  upgrade) locally and on staging;
- what it drops holds no data you need: a column or table added by the bad
  release, written only since the deploy, is usually fine to lose; anything
  older is not;
- it is not a one-way data rewrite and does not refuse to run (the pass
  ledger migration refuses to drop payment records unless
  `ALLOW_PASS_LEDGER_DROP` is set: never set it in production).

Take a backup first, run the downgrade with the image that contains the
migration, then roll the image back.

## When to restore from backup instead

Restore the database (and, if needed, the uploaded files) from backup
([backups.md](backups.md#restoring)) when:

- data was deleted or overwritten (a bad data migration, a bug, a mistaken
  manual query);
- the needed downgrade is one-way or would drop data you need;
- the database or the server disk is lost.

A restore loses every write since the backup: sign-ups, saved work, and
passes bought in that window. Before restoring, take a fresh backup of the
current state, and afterwards check the Stripe dashboard for payments made
since the backup, so the pass holders can be restored by hand. Stop the
backend, worker and beat during the restore.
