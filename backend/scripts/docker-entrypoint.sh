#!/usr/bin/env bash
set -euo pipefail

# Variables fournies par Compose (environment) : pas de lecture du .env ici.
echo "Running Prisma tasks..."
if [ "${NODE_ENV:-}" != "production" ]; then
  node_modules/.bin/prisma generate
fi

if ! node_modules/.bin/prisma migrate deploy; then
  cat >&2 <<'MSG'

ERROR: database migration failed (details above).
Most likely cause: this database was created with the OLD migration history
(before the single baseline migration 20261118120000_init), so Prisma tries to
create tables that already exist.
  - Throw the data away and start clean:   make clean   then   make
  - Or keep the data and mark the baseline as applied (the database must already
    match the current schema), then restart the backend:
      docker compose run --rm --no-deps --entrypoint node_modules/.bin/prisma \
        backend migrate resolve --applied 20261118120000_init
      docker compose restart backend
MSG
  exit 1
fi
echo "Migrations deployed"

# L'appli se connecte avec un rôle restreint (voir provision-db-role.js), mot de passe tiré au hasard.
APP_DB_PASSWORD="$(openssl rand -hex 24)"
export APP_DB_PASSWORD
DATABASE_URL="$(node scripts/provision-db-role.js)"
export DATABASE_URL
# Retire le compte propriétaire de l'environnement de l'appli : s'il fuitait, il contournerait
# le rôle restreint. (L'appli ne lit pas POSTGRES_*.)
unset APP_DB_PASSWORD POSTGRES_USER POSTGRES_PASSWORD POSTGRES_DB

exec "$@"
