#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB_NAME="${LOCAL_DB_NAME:-injenerate}"

if ! pg_isready >/dev/null 2>&1; then
  if command -v pg_ctlcluster >/dev/null 2>&1; then
    sudo pg_ctlcluster 16 main start
  fi
fi

sudo -u postgres psql -v ON_ERROR_STOP=1 -c "select 1" >/dev/null
sudo -u postgres psql -v ON_ERROR_STOP=1 -tc "select 1 from pg_database where datname='${DB_NAME}'" | grep -q 1 \
  || sudo -u postgres createdb "${DB_NAME}"
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" -f "${ROOT}/scripts/local-auth-stub.sql"
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" -f "${ROOT}/supabase/migrations/20261223120000_saved_characters.sql"
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" -f "${ROOT}/supabase/migrations/20261223140000_publishable_upsert.sql"
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" -f "${ROOT}/supabase/migrations/20261223150000_kitchen_public_read.sql"
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" -c "grant connect on database ${DB_NAME} to ubuntu;"
sudo -u postgres psql -v ON_ERROR_STOP=1 -d "${DB_NAME}" -c "grant usage on schema public to ubuntu; grant all on all tables in schema public to ubuntu; grant all on all functions in schema public to ubuntu;"

echo "Local database ${DB_NAME} is ready."
