#!/usr/bin/env bash
# Dump Barfi's Supabase database (public + auth schemas) and encrypt it with gpg.
# Used by .github/workflows/db-backup.yml; can also be run by hand. See docs/BACKUPS.md.
#
# Required env:  SUPABASE_DB_URL     postgres connection string (Supabase session pooler)
#                BACKUP_PASSPHRASE   passphrase for gpg --symmetric (AES256)
# Optional env:  OUT_DIR             where to write the encrypted file (default: ./backup-out)
#                PG_BIN              directory holding pg_dump/pg_dumpall (default: from PATH)
#                BACKUP_NAME         base name of the file (default: barfi-db-<UTC timestamp>)
#                PGSSLMODE           defaults to "require"
#
# Output: $OUT_DIR/$BACKUP_NAME.tar.gpg, a tarball with
#   schema.dump  pg_dump -Fc --schema-only of the public schema (tables, functions, triggers, RLS policies, grants)
#   data.dump    pg_dump -Fc --data-only of the public and auth schemas (learners' accounts and progress)
#   roles.sql    pg_dumpall --roles-only --no-role-passwords (reference only; best effort)
#   cron_jobs.sql  the pg_cron schedules, as cron.schedule(...) calls (best effort)
#   MANIFEST.txt server/client versions, table row counts, time of the dump
# The auth schema's structure is not restored from the dump: every Supabase project already has it.
set -euo pipefail

fail() { echo "::error::$*" >&2; exit 1; }

[ -n "${SUPABASE_DB_URL:-}" ] || fail "Secret SUPABASE_DB_URL is not set. Add it under Settings → Secrets and variables → Actions (see docs/BACKUPS.md)."
[ -n "${BACKUP_PASSPHRASE:-}" ] || fail "Secret BACKUP_PASSPHRASE is not set. Add it under Settings → Secrets and variables → Actions (see docs/BACKUPS.md)."

export PGSSLMODE="${PGSSLMODE:-require}"
OUT_DIR="${OUT_DIR:-backup-out}"
BACKUP_NAME="${BACKUP_NAME:-barfi-db-$(date -u +%Y%m%dT%H%M%SZ)}"
bin() { if [ -n "${PG_BIN:-}" ]; then echo "$PG_BIN/$1"; else command -v "$1"; fi; }
PG_DUMP="$(bin pg_dump)"; PG_DUMPALL="$(bin pg_dumpall)"; PSQL="$(bin psql)"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$OUT_DIR" "$work/$BACKUP_NAME"
dir="$work/$BACKUP_NAME"

server_version="$("$PSQL" --dbname="$SUPABASE_DB_URL" -XAtc 'show server_version' 2>"$work/err")" \
  || { sed -E 's#postgres(ql)?://[^@ ]*@#postgresql://***@#g' "$work/err" >&2; fail "Could not connect to the database. Check SUPABASE_DB_URL (session pooler string, with the password)."; }
echo "Server: PostgreSQL $server_version; client: $("$PG_DUMP" --version)"

# Structure of the app's own schema.
"$PG_DUMP" --dbname="$SUPABASE_DB_URL" -Fc --schema-only --schema=public --file="$dir/schema.dump"

# Rows of the app's tables and of Supabase Auth (users, identities, ...). Auth's own migration
# bookkeeping is left out: a new project already has it, and restoring it would clash.
"$PG_DUMP" --dbname="$SUPABASE_DB_URL" -Fc --data-only --schema=public --schema=auth \
  --exclude-table='auth.schema_migrations' --file="$dir/data.dump"

# Custom roles, if any (Supabase's own roles exist in every project). Never fatal.
if ! "$PG_DUMPALL" --dbname="$SUPABASE_DB_URL" --roles-only --no-role-passwords --file="$dir/roles.sql" 2>"$work/roles.err"; then
  echo "::warning::Roles were not dumped (pg_dumpall --roles-only failed); the schema and data dumps are unaffected."
  : >"$dir/roles.sql"
fi

# pg_cron schedules (0009_league_cohorts.sql) live in the cron schema, outside the dumps; keep them as
# cron.schedule calls so a restore can re-create them. Never fatal.
: >"$dir/cron_jobs.sql"
if [ "$("$PSQL" --dbname="$SUPABASE_DB_URL" -XAtc "select to_regclass('cron.job') is not null")" = "t" ]; then
  "$PSQL" --dbname="$SUPABASE_DB_URL" -XAt >"$dir/cron_jobs.sql" 2>"$work/cron.err" <<'SQL' \
    || echo "::warning::pg_cron jobs were not saved (could not read cron.job)."
select case when jobname is null then format('select cron.schedule(%L, %L);', schedule, command)
            else format('select cron.schedule(%L, %L, %L);', jobname, schedule, command) end
from cron.job where database = current_database() order by jobid;
SQL
fi

{
  echo "backup:  $BACKUP_NAME"
  echo "taken:   $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "server:  PostgreSQL $server_version"
  echo "client:  $("$PG_DUMP" --version)"
  echo
  echo "rows per table (approximate, from pg_stat_user_tables):"
  "$PSQL" --dbname="$SUPABASE_DB_URL" -XAt -F $'\t' <<'SQL'
select format('%s.%s', schemaname, relname), n_live_tup
from pg_stat_user_tables where schemaname in ('public', 'auth') order by 1;
SQL
} >"$dir/MANIFEST.txt"

tar -C "$work" -cf "$work/$BACKUP_NAME.tar" "$BACKUP_NAME"
# Passphrase goes through a file descriptor, never the command line.
gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
  --symmetric --cipher-algo AES256 --output "$OUT_DIR/$BACKUP_NAME.tar.gpg" "$work/$BACKUP_NAME.tar" \
  3<<<"$BACKUP_PASSPHRASE"

ls -l "$dir"
echo "Wrote $OUT_DIR/$BACKUP_NAME.tar.gpg ($(du -h "$OUT_DIR/$BACKUP_NAME.tar.gpg" | cut -f1))"
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  echo "name=$BACKUP_NAME" >>"$GITHUB_OUTPUT"
  echo "file=$OUT_DIR/$BACKUP_NAME.tar.gpg" >>"$GITHUB_OUTPUT"
fi
