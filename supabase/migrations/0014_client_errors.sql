-- Barfi error monitoring without a third-party service: crashes in the app (website and Android) and failures in the
-- serverless functions are counted in public.client_errors, and the admin page lists them grouped.
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0005_admin.sql.
-- Safe to run again: every statement is idempotent. It changes no existing table, policy or auth setting.
--
-- Security:
--   * public.client_errors has row level security on and no policies, and every grant is revoked from anon and
--     authenticated: learners can never read, change or delete it, and cannot insert into it directly.
--   * Reports come only through public.log_client_error(), SECURITY DEFINER, callable by anon and authenticated (a
--     crash can happen before sign-in) and by the service role (api/teacher.ts). It takes the user id from the
--     caller's own session (auth.uid()), never from its arguments, cuts every text to a fixed length, and is rate
--     limited: one row per error (fingerprint) per UTC day with a count, at most 30 counted reports of one error per
--     minute, and at most 120 new errors a minute across everyone. Reports over a limit are dropped ('limited').
--   * Rows older than 90 days are cleared now and then by log_client_error itself.
--   * public.admin_errors() is SECURITY DEFINER and raises 42501 unless public.is_admin() says the caller is an admin.
--   * search_path is pinned on both functions.
--
-- Privacy: no email, name, IP address or page query is stored. The app sends the path and the in-app view only, and
-- removes email addresses, long tokens and ids from messages before sending (src/lib/errorReport.ts).

-- ---------- table ----------
create table if not exists public.client_errors (
  id            bigint generated always as identity primary key,
  fingerprint   text not null,                                     -- md5 of platform, source, message and first stack line
  day           date not null default (now() at time zone 'utc')::date,
  created_at    timestamptz not null default now(),                -- first seen that day
  last_seen     timestamptz not null default now(),
  count         int not null default 1 check (count >= 1),
  user_id       uuid references auth.users (id) on delete set null, -- the last signed-in learner who hit it, if any
  app_version   text,
  platform      text not null default 'web' check (platform in ('web', 'android', 'server')),
  source        text,                                              -- onerror | unhandledrejection | react | api/teacher …
  route         text,
  message       text not null,
  stack         text,
  user_agent    text,
  minute_start  timestamptz not null default now(),                -- rate limit window for this row
  minute_count  int not null default 1
);
create unique index if not exists client_errors_fingerprint_day on public.client_errors (fingerprint, day);
create index if not exists client_errors_last_seen on public.client_errors (last_seen desc);
create index if not exists client_errors_created on public.client_errors (created_at desc);

alter table public.client_errors enable row level security;
revoke all on table public.client_errors from anon, authenticated, public;
grant all on table public.client_errors to service_role;

-- ---------- log_client_error: record one report (returns 'logged', 'limited' or 'ignored') ----------
create or replace function public.log_client_error(
  p_message    text,
  p_stack      text default null,
  p_route      text default null,
  p_version    text default null,
  p_platform   text default 'web',
  p_user_agent text default null,
  p_source     text default null
)
returns text
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  msg      text := left(btrim(coalesce(p_message, '')), 500);
  stk      text := nullif(left(coalesce(p_stack, ''), 4000), '');
  plat     text := case when p_platform in ('web', 'android', 'server') then p_platform else 'web' end;
  src      text := nullif(left(btrim(coalesce(p_source, '')), 40), '');
  first_frame text := left(split_part(coalesce(stk, ''), E'\n', case when coalesce(stk, '') ~ '^[^\n]*Error' then 2 else 1 end), 300);
  fp       text;
  today    date := (now() at time zone 'utc')::date;
  existing boolean;
begin
  if msg = '' then
    return 'ignored';
  end if;
  fp := md5(plat || '|' || coalesce(src, '') || '|' || msg || '|' || btrim(first_frame));
  select true into existing from public.client_errors where fingerprint = fp and day = today;

  -- Many different new errors in one minute (a loop, or someone flooding the table): keep the first 120.
  if existing is null and (select count(*) from public.client_errors where created_at > now() - interval '1 minute') >= 120 then
    return 'limited';
  end if;

  insert into public.client_errors as e (fingerprint, day, user_id, app_version, platform, source, route, message, stack, user_agent)
  values (fp, today, auth.uid(), nullif(left(btrim(coalesce(p_version, '')), 40), ''), plat, src,
          nullif(left(btrim(coalesce(p_route, '')), 200), ''), msg, stk, nullif(left(coalesce(p_user_agent, ''), 300), ''))
  on conflict (fingerprint, day) do update
     set count        = e.count + 1,
         last_seen    = now(),
         user_id      = coalesce(excluded.user_id, e.user_id),
         app_version  = coalesce(excluded.app_version, e.app_version),
         route        = coalesce(excluded.route, e.route),
         user_agent   = coalesce(excluded.user_agent, e.user_agent),
         minute_start = case when e.minute_start < now() - interval '1 minute' then now() else e.minute_start end,
         minute_count = case when e.minute_start < now() - interval '1 minute' then 1 else e.minute_count + 1 end
   where e.minute_start < now() - interval '1 minute' or e.minute_count < 30;
  if not found then
    return 'limited';
  end if;

  -- Housekeeping, about once in 200 reports: forget errors older than 90 days.
  if random() < 0.005 then
    delete from public.client_errors where day < today - 90;
  end if;
  return 'logged';
end;
$$;

-- ---------- admin_errors: errors of the last p_days days (1 to 90), grouped, most recent first ----------
create or replace function public.admin_errors(p_days int default 7)
returns table (
  fingerprint  text,
  message      text,
  route        text,
  app_version  text,
  platform     text,
  source       text,
  stack        text,
  count        bigint,
  days         int,
  users        int,
  first_seen   timestamptz,
  last_seen    timestamptz
)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  n int := least(greatest(coalesce(p_days, 7), 1), 90);
begin
  if not public.is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  return query
    select g.fingerprint, l.message, l.route, l.app_version, l.platform, l.source, l.stack,
           g.count, g.days, g.users, g.first_seen, g.last_seen
      from (select c.fingerprint,
                   sum(c.count)::bigint              as count,
                   count(*)::int                     as days,
                   count(distinct c.user_id)::int    as users,
                   min(c.created_at)                 as first_seen,
                   max(c.last_seen)                  as last_seen
              from public.client_errors c
             where c.day > (now() at time zone 'utc')::date - n
             group by c.fingerprint) g
      cross join lateral (
        select c.message, c.route, c.app_version, c.platform, c.source, c.stack
          from public.client_errors c
         where c.fingerprint = g.fingerprint
         order by c.last_seen desc
         limit 1) l
     order by g.last_seen desc
     limit 200;
end;
$$;

revoke all on function public.log_client_error(text, text, text, text, text, text, text) from public;
grant execute on function public.log_client_error(text, text, text, text, text, text, text) to anon, authenticated, service_role;
revoke all on function public.admin_errors(int) from public, anon;
grant execute on function public.admin_errors(int) to authenticated;
