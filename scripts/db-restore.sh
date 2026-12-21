#!/usr/bin/env bash
# Restore a backup made by scripts/db-backup.sh into a NEW, empty Supabase project. See docs/BACKUPS.md.
#
# Usage:  TARGET_DB_URL='postgresql://postgres.<ref>:<password>@<host>:5432/postgres' \
#         BACKUP_PASSPHRASE='...' scripts/db-restore.sh barfi-db-20260101T213000Z.tar.gpg
# Optional env: PG_BIN (directory with pg_restore/psql), PGSSLMODE (default "require").
#
# Steps: decrypt → extensions → public schema (tables, functions, policies, grants) → data of public and
# auth in one transaction with triggers off (so foreign keys and "guard" triggers don't fire on old rows)
# → pg_cron schedules → row counts. Stops at the first error; the data step is all or nothing.
set -euo pipefail

fail() { echo "error: $*" >&2; exit 1; }
{ [ $# -eq 1 ] && [ -f "$1" ]; } || fail "usage: TARGET_DB_URL=... BACKUP_PASSPHRASE=... $0 <backup>.tar.gpg"
[ -n "${TARGET_DB_URL:-}" ] || fail "TARGET_DB_URL is not set (the new project's session pooler connection string)."
[ -n "${BACKUP_PASSPHRASE:-}" ] || fail "BACKUP_PASSPHRASE is not set."

export PGSSLMODE="${PGSSLMODE:-require}"
bin() { if [ -n "${PG_BIN:-}" ]; then echo "$PG_BIN/$1"; else command -v "$1"; fi; }
PG_RESTORE="$(bin pg_restore)"; PSQL="$(bin psql)"
psql_t() { "$PSQL" --dbname="$TARGET_DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$1" 3<<<"$BACKUP_PASSPHRASE" \
  | tar -C "$work" -xf -
dir="$(find "$work" -mindepth 1 -maxdepth 1 -type d | head -n1)"
{ [ -f "$dir/schema.dump" ] && [ -f "$dir/data.dump" ]; } || fail "not a Barfi backup (schema.dump/data.dump missing)"
head -n 4 "$dir/MANIFEST.txt" 2>/dev/null || true

if [ "$(psql_t -Atc 'select count(*) from auth.users')" != "0" ]; then
  fail "the target already has users in auth.users; restore only into a new, empty project."
fi

echo "1/4 extensions"
psql_t <<'SQL'
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;
SQL
psql_t -c 'create extension if not exists pg_cron' 2>/dev/null \
  || echo "warning: pg_cron could not be enabled (Database → Extensions); league schedules are skipped."

echo "2/4 schema (public)"
# The public schema itself already exists in every project; restore everything inside it.
"$PG_RESTORE" -l "$dir/schema.dump" | grep -vE '^[0-9]+; [0-9]+ [0-9]+ (SCHEMA|COMMENT) - (public|SCHEMA public) ' >"$work/schema.list"
"$PG_RESTORE" --dbname="$TARGET_DB_URL" --no-owner --exit-on-error --single-transaction \
  --use-list="$work/schema.list" "$dir/schema.dump"

echo "3/4 data (public + auth)"
"$PG_RESTORE" --file=- "$dir/data.dump" \
  | psql_t --single-transaction -c 'set session_replication_role = replica' -f - >/dev/null

echo "4/4 pg_cron schedules"
if [ -s "$dir/cron_jobs.sql" ] && [ "$(psql_t -Atc "select to_regclass('cron.job') is not null")" = "t" ]; then
  psql_t -f "$dir/cron_jobs.sql" >/dev/null
else
  echo "  none restored"
fi

psql_t -Atc "select 'auth.users: ' || count(*) from auth.users"
psql_t -Atc "select 'public.progress: ' || count(*) from public.progress"
psql_t -Atc "select 'public.profiles: ' || count(*) from public.profiles"
echo "Restore finished."
