# Database backups

Barfi's learners' accounts and progress live in Supabase. A GitHub Actions workflow takes an encrypted copy of the
database every night, so it can be rebuilt in a new Supabase project if the current one is lost.

## What runs and when

[`.github/workflows/db-backup.yml`](../.github/workflows/db-backup.yml) runs every night at **21:30 UTC (02:00 Kabul
time)** and whenever it is started by hand. It:

1. installs a PostgreSQL client from the PGDG apt repository that matches the server's major version (17, or newer
   if Supabase has upgraded);
2. runs [`scripts/db-backup.sh`](../scripts/db-backup.sh), which uses `pg_dump` (custom format, `-Fc`) to write:
   - `schema.dump`: the `public` schema's structure (tables, functions, triggers, RLS policies, grants);
   - `data.dump`: every row in the `public` and `auth` schemas (users, identities, progress, profiles, social
     tables, purchases, entitlements, ...), without `auth.schema_migrations`;
   - `cron_jobs.sql`: the pg_cron schedules (league jobs from `0009_league_cohorts.sql`);
   - `roles.sql` (roles without passwords, for reference) and `MANIFEST.txt` (versions and row counts);
3. packs them into one tar file and encrypts it with `gpg --symmetric --cipher-algo AES256` and `BACKUP_PASSPHRASE`;
4. uploads it as an artifact named `barfi-db-<UTC date and time>`, kept for **90 days**.

The job fails with a clear message if either secret is missing, and never prints them. The `auth` schema's
structure is not backed up on purpose: every Supabase project creates it itself.

## Setup: two repository secrets

In GitHub: **Settings → Secrets and variables → Actions → New repository secret**.

| Secret | Value |
|---|---|
| `SUPABASE_DB_URL` | Supabase dashboard → **Project Settings → Database → Connection string**, choose **Session pooler**, and paste it with your database password in place of `[YOUR-PASSWORD]`. It looks like `postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres`. Use the session pooler (port 5432), not the direct connection (IPv6 only, which GitHub runners lack) or the transaction pooler (6543). |
| `BACKUP_PASSPHRASE` | A long random passphrase, e.g. from `openssl rand -base64 32`. **Store it somewhere safe outside GitHub** (a password manager): without it no backup can be opened, and GitHub will not show it again. |

Then run the workflow once by hand (below) to check it works.

## Run it by hand

GitHub: **Actions → Database backup → Run workflow** (branch `main`). Or with the GitHub CLI:

```sh
gh workflow run db-backup.yml --repo Laal-Community/barfi
```

Note: scheduled workflows only run from the default branch, and GitHub pauses them in a public repository after 60
days without activity; the Actions page then shows a button to turn them back on.

## Download and decrypt

GitHub: open a successful run of **Database backup** and download the artifact at the bottom of the page (it
arrives as a `.zip` holding the `.tar.gpg` file). Or:

```sh
gh run download <run-id> --repo Laal-Community/barfi --dir backups
```

To look inside without restoring:

```sh
gpg --decrypt barfi-db-20270101T213000Z.tar.gpg | tar -xf -   # asks for BACKUP_PASSPHRASE
pg_restore --list barfi-db-20270101T213000Z/data.dump          # list what is in it
```

## Restore into a new Supabase project

You need `gpg` and a PostgreSQL client at least as new as the backup's server (see `MANIFEST.txt`; e.g.
`postgresql-client-17`).

1. Create a new Supabase project (same region if you can). Do not run the migrations and do not sign anyone up: the
   restore creates the `public` schema itself and refuses to run if `auth.users` already has rows.
2. Copy the new project's **session pooler** connection string, with its password.
3. Run:

   ```sh
   TARGET_DB_URL='postgresql://postgres.<new-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres' \
   BACKUP_PASSPHRASE='...' \
   scripts/db-restore.sh barfi-db-20270101T213000Z.tar.gpg
   ```

   [`scripts/db-restore.sh`](../scripts/db-restore.sh) decrypts the file, enables `pgcrypto`, `pg_trgm` and
   `pg_cron`, restores the `public` schema with `pg_restore --no-owner`, loads the `public` and `auth` data in one
   transaction with triggers off (`session_replication_role = replica`, so guards and foreign keys don't fire on
   old rows), re-creates the pg_cron jobs, and prints row counts. It stops at the first error.

   The same by hand, if you prefer:

   ```sh
   pg_restore -l schema.dump | grep -vE 'SCHEMA - public |COMMENT - SCHEMA public ' > schema.list
   pg_restore --dbname="$TARGET_DB_URL" --no-owner --exit-on-error --single-transaction --use-list=schema.list schema.dump
   pg_restore --file=- data.dump | psql "$TARGET_DB_URL" -v ON_ERROR_STOP=1 --single-transaction \
     -c 'set session_replication_role = replica' -f -
   psql "$TARGET_DB_URL" -f cron_jobs.sql
   ```

4. In the new project, set up Authentication again (Site URL, Redirect URLs, the Google provider), as in the
   README's Supabase section, then point `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (`.env.production` and
   Vercel) at it. Learners sign in with their old passwords; existing sessions end, so everyone signs in once.

Passwords are restored as their hashes, so they keep working. If the new project's Auth is much newer than the
backup, the data load can fail on a changed `auth` table; restore into a project created soon after the backup, or
ask Supabase support.

## Supabase's own backups

Supabase takes daily backups of its own, but they can only be downloaded or restored on the **Pro plan** and above
(point-in-time recovery is a paid add-on). On the Free plan, this workflow is the backup. Artifacts of a public
repository can be downloaded by anyone with read access, which is why every backup is encrypted.
