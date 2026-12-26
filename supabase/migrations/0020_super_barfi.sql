-- Barfi Super (سوپر برفی) as ONE status for the whole app, the admin's Super list, and the tutor's daily limits.
-- Additive only: two new tables and new functions; no existing table, policy or function is changed.
--
--   * public.super_members        Super users an admin added by hand (Admin › Super Barfi). Keyed by email so a learner
--                                 can be added before they sign up; "gift" (free) or "paid" (+ optional amount and note),
--                                 optional end date (null = no end). Expired rows stay for the analytics.
--   * public.barfi_super_until(u) THE single source of truth for "is this learner Super": the latest end of an admin
--                                 grant (null end = for ever) and of Super bought in the app (entitlements.plus_until,
--                                 read only; payment code untouched). Used by tutor_quota (server limits) and my_super
--                                 (the app's unlimited energy).
--   * public.my_super()           the signed-in learner's own Super end (ms) for the app.
--   * public.tutor_usage          usage COUNTERS only: user, kind ('call' | 'chat'), time. Never any call or chat text.
--                                 Rows older than 2 days are deleted every night (pg_cron).
--   * public.tutor_quota(k, take) the tutor limits, checked (and when take = true, used) atomically per learner:
--                                   free  : 1 call a day (2 minutes), 5 text messages a day      (Asia/Kabul days)
--                                   Super : 2 calls a day (5 minutes each), 30 text messages per rolling 12 hours
--                                 Mirrored in api/_lib/tutor/plans.ts (PLAN_LIMITS; a test checks they match).
--   * admin_super_list/add/expire/remove   Admin › Super Barfi, checked with is_admin() like every admin function.
--
-- Idempotent: safe to run again. Needs 0003 (entitlements), 0005 (admins / is_admin) and pg_cron (0019 enables it).
-- Tested by supabase/super_barfi.sql.test.ts.

-- ---------- admin-managed Super users ----------
create table if not exists public.super_members (
  email      text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  kind       text not null check (kind in ('gift', 'paid')),
  amount_afn numeric(12, 2) check (amount_afn is null or amount_afn >= 0),
  note       text check (note is null or char_length(note) <= 300),
  until      timestamptz,                                  -- null = Super with no end date
  added_by   text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.super_members enable row level security;
revoke all on table public.super_members from anon, authenticated, public;

-- ---------- tutor usage counters (no text, ever) ----------
create table if not exists public.tutor_usage (
  id      bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind    text not null check (kind in ('call', 'chat')),
  at      timestamptz not null default now()
);
create index if not exists tutor_usage_user_kind_at on public.tutor_usage (user_id, kind, at desc);
alter table public.tutor_usage enable row level security;
revoke all on table public.tutor_usage from anon, authenticated, public;

-- ---------- the one Super status ----------
-- Milliseconds since 1970 when the learner's Super ends (253402300799000 = 9999-12-31 for "no end"), or null when they
-- never had it. Super is active when the result is in the future.
create or replace function public.barfi_super_until(p_user uuid)
returns bigint
language sql stable security definer set search_path = '' as $$
  with g as (
    select case when m.until is null then 253402300799000::bigint else floor(extract(epoch from m.until) * 1000)::bigint end as ms
      from public.super_members m join auth.users u on lower(u.email) = m.email
     where u.id = p_user
    union all
    select floor(extract(epoch from e.plus_until) * 1000)::bigint
      from public.entitlements e where e.user_id = p_user and e.plus_until is not null
  )
  select max(ms) from g;
$$;

create or replace function public.my_super()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  ms bigint;
begin
  if me is null then return jsonb_build_object('until', null, 'active', false); end if;
  ms := public.barfi_super_until(me);
  return jsonb_build_object('until', ms, 'active', coalesce(ms > floor(extract(epoch from now()) * 1000), false));
end $$;

-- ---------- tutor limits ----------
-- p_kind 'call' | 'chat'. With p_take the use is recorded when it is allowed. Returns
-- {"ok", "plan": "free"|"super", "kind", "used", "limit", "remaining", "reset_at" (ms), "call_seconds", "super_until"}.
-- Locked per learner and kind, so two requests at the same moment can't both take the last one.
create or replace function public.tutor_quota(p_kind text, p_take boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  t0 timestamptz := now();
  su bigint;
  is_super boolean;
  lim int;
  since timestamptz;
  reset timestamptz;
  used int;
  oldest timestamptz;
  ok boolean;
  day0 timestamptz := (date_trunc('day', t0 at time zone 'Asia/Kabul')) at time zone 'Asia/Kabul';
begin
  if me is null then raise exception 'tutor_quota: sign in first' using errcode = '42501'; end if;
  if p_kind not in ('call', 'chat') then raise exception 'tutor_quota: bad kind' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text || ':' || p_kind, 0));

  su := public.barfi_super_until(me);
  is_super := coalesce(su > floor(extract(epoch from t0) * 1000), false);

  if p_kind = 'call' then
    lim := case when is_super then 2 else 1 end;            -- calls per Kabul day
    since := day0; reset := day0 + interval '1 day';
  elsif is_super then
    lim := 30;                                               -- Super: 30 messages per rolling 12 hours
    since := t0 - interval '12 hours'; reset := null;
  else
    lim := 5;                                                -- free: 5 messages per Kabul day
    since := day0; reset := day0 + interval '1 day';
  end if;

  select count(*), min(at) into used, oldest from public.tutor_usage where user_id = me and kind = p_kind and at > since;
  ok := used < lim;
  if ok and coalesce(p_take, false) then
    insert into public.tutor_usage (user_id, kind, at) values (me, p_kind, t0);
    used := used + 1;
    if oldest is null then oldest := t0; end if;
  end if;
  if reset is null then reset := coalesce(oldest, t0) + interval '12 hours'; end if;

  return jsonb_build_object(
    'ok', ok, 'plan', case when is_super then 'super' else 'free' end, 'kind', p_kind,
    'used', used, 'limit', lim, 'remaining', greatest(0, lim - used),
    'reset_at', floor(extract(epoch from reset) * 1000),
    'call_seconds', case when is_super then 300 else 120 end,
    'super_until', su);
end $$;

create or replace function public.tutor_usage_purge()
returns void
language sql security definer set search_path = '' as $$
  delete from public.tutor_usage where at < now() - interval '2 days';
$$;

-- ---------- admin: Super Barfi ----------
-- Every Super user: those an admin added (source 'admin') and those who bought Super in the app (source 'app',
-- read only: kind 'paid', end = entitlements.plus_until).
create or replace function public.admin_super_list()
returns table (email text, source text, kind text, amount_afn numeric, note text, until timestamptz, added_by text,
               created_at timestamptz, updated_at timestamptz, has_account boolean)
language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return query
    select m.email, 'admin'::text, m.kind, m.amount_afn, m.note, m.until, m.added_by, m.created_at, m.updated_at,
           exists (select 1 from auth.users u where lower(u.email) = m.email)
      from public.super_members m
    union all
    select lower(u.email)::text, 'app'::text, 'paid'::text, null::numeric, null::text, e.plus_until, null::text,
           coalesce((select min(p.paid_at) from public.purchases p where p.user_id = e.user_id and p.status = 'paid' and p.product = 'plus30'), e.updated_at),
           e.updated_at, true
      from public.entitlements e join auth.users u on u.id = e.user_id
     where e.plus_until is not null
    order by 8 desc;
end $$;

-- Add or update an admin Super grant. p_kind 'gift' | 'paid' is required; p_until null = no end date.
create or replace function public.admin_super_add(p_email text, p_kind text, p_until timestamptz default null,
                                                  p_amount numeric default null, p_note text default null)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  target text := lower(trim(coalesce(p_email, '')));
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  if target !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid email' using errcode = '22023'; end if;
  if p_kind is null or p_kind not in ('gift', 'paid') then raise exception 'choose gift or paid' using errcode = '22023'; end if;
  if p_amount is not null and p_amount < 0 then raise exception 'bad amount' using errcode = '22023'; end if;
  insert into public.super_members as s (email, kind, amount_afn, note, until, added_by)
    values (target, p_kind, case when p_kind = 'paid' then p_amount end, nullif(left(trim(coalesce(p_note, '')), 300), ''), p_until, me)
  on conflict (email) do update set kind = excluded.kind, amount_afn = excluded.amount_afn, note = excluded.note,
    until = excluded.until, added_by = excluded.added_by, updated_at = now();
end $$;

-- End an admin grant now (the row stays, counted as expired).
create or replace function public.admin_super_expire(p_email text)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  update public.super_members set until = least(coalesce(until, now()), now()), updated_at = now() where email = lower(trim(coalesce(p_email, '')));
end $$;

-- Delete an admin grant (Super bought in the app is not touched).
create or replace function public.admin_super_remove(p_email text)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  delete from public.super_members where email = lower(trim(coalesce(p_email, '')));
end $$;

-- ---------- grants ----------
revoke all on function public.barfi_super_until(uuid) from public, anon, authenticated;
grant execute on function public.barfi_super_until(uuid) to service_role;
revoke all on function public.my_super() from public, anon;
grant execute on function public.my_super() to authenticated;
revoke all on function public.tutor_quota(text, boolean) from public, anon;
grant execute on function public.tutor_quota(text, boolean) to authenticated;
revoke all on function public.tutor_usage_purge() from public, anon, authenticated;
grant execute on function public.tutor_usage_purge() to service_role;
revoke all on function public.admin_super_list() from public, anon;
grant execute on function public.admin_super_list() to authenticated;
revoke all on function public.admin_super_add(text, text, timestamptz, numeric, text) from public, anon;
grant execute on function public.admin_super_add(text, text, timestamptz, numeric, text) to authenticated;
revoke all on function public.admin_super_expire(text) from public, anon;
grant execute on function public.admin_super_expire(text) to authenticated;
revoke all on function public.admin_super_remove(text) from public, anon;
grant execute on function public.admin_super_remove(text) to authenticated;

-- ---------- schedule (pg_cron) ----------
create extension if not exists pg_cron;
select cron.schedule('barfi-tutor-usage-purge', '41 3 * * *', 'select public.tutor_usage_purge()');
