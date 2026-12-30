-- Certificate verification and the Super verified badge.
-- Additive only: one new table and new functions. No existing table, policy, grant or function is changed.
-- Run once in the Supabase SQL editor after 0021_energy_18h.sql (0022 is taken by an open branch; the numbers only
-- order the files). Needs 0001 (progress), 0005 (admins / is_admin) and 0020 (barfi_super_until).
-- Idempotent: safe to run again. Undo with supabase/rollback/0023_certificate_verification_rollback.sql.
--
--   * public.certificates                 one row per certificate a learner earned: its public verification id
--                                         (16 random characters, ~80 bits, made by the server, never by the app), the
--                                         learner, the track key, the number printed on the certificate (BRF-XXXX-XXXX),
--                                         the name on it, the track's name in fa/ps/en, the day earned and, if an admin
--                                         revoked it, when and why. Learners read only their own rows; nobody writes
--                                         the table directly.
--   * public.certificate_issue(...)       the signed-in learner registers a certificate the app made (lazily, the
--                                         first time it is shown while online). The same track returns the same id;
--                                         the name and track names may be updated while it is not revoked. The track's
--                                         final exams must be in the learner's saved progress.
--   * public.verify_certificate(id)       PUBLIC (no sign-in): valid / revoked / not_found, with the name, the track
--                                         names, the day, the printed number and whether the learner is Super now.
--                                         Never the user id, email or anything else.
--   * public.admin_certificate_revoke(..) an admin revokes (or restores) a certificate.
--   * public.super_badges(ids)            which of the given learners are Super right now (for the blue badge beside
--                                         their name). Answers only the ids, never an end date or how Super was given.
--
-- The ids use the alphabet 23456789ABCDEFGHJKLMNPQRSTUVWXYZ (no 0/O, 1/I), shown as XXXX-XXXX-XXXX-XXXX.

-- ---------- table ----------
create table if not exists public.certificates (
  id             text primary key check (id ~ '^[2-9A-HJ-NP-Z]{16}$'),
  user_id        uuid not null references auth.users (id) on delete cascade,
  track_key      text not null check (char_length(track_key) between 1 and 80),
  cert_no        text check (cert_no is null or cert_no ~ '^BRF-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$'),
  learner_name   text not null check (char_length(learner_name) between 1 and 60),
  track_names    jsonb not null default '{}'::jsonb check (jsonb_typeof(track_names) = 'object'),
  issued_on      date not null,
  revoked_at     timestamptz,
  revoked_reason text check (revoked_reason is null or char_length(revoked_reason) <= 300),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, track_key)
);
create index if not exists certificates_user_idx on public.certificates (user_id);
alter table public.certificates enable row level security;
revoke all on table public.certificates from anon, authenticated, public;

drop policy if exists "certificates_select_own" on public.certificates;
create policy "certificates_select_own" on public.certificates
  for select to authenticated using ((select auth.uid()) = user_id);
grant select on table public.certificates to authenticated;

-- ---------- helpers ----------
-- 16 characters from 32 (5 bits each) out of md5 over two random uuids: uniform and unpredictable.
create or replace function public.certificate_new_id()
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  abc constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  b bytea := decode(md5(gen_random_uuid()::text || clock_timestamp()::text || gen_random_uuid()::text), 'hex');
  s text := '';
begin
  for i in 0..15 loop s := s || substr(abc, (get_byte(b, i) % 32) + 1, 1); end loop;
  return s;
end $$;

-- "k7qm 3xrt-9pwd_hb2f", a pasted URL, or the 16 characters: the plain 16 characters, or null.
create or replace function public.certificate_norm_id(p_id text)
returns text
language sql immutable set search_path = '' as $$
  select case when x ~ '^[2-9A-HJ-NP-Z]{16}$' then x end
    from (select upper(regexp_replace(regexp_replace(coalesce(p_id, ''), '^.*/verify/', ''), '[^A-Za-z0-9]', '', 'g')) as x) q;
$$;

-- ---------- issue (signed-in learner) ----------
-- p_track_key  the app's track key ("en:a1", "code:git", …)
-- p_cert_no    the number the app printed (BRF-XXXX-XXXX)
-- p_day        the day it was earned (YYYY-MM-DD)
-- p_name       the name on the certificate
-- p_names      {"fa": "...", "ps": "...", "en": "..."} the track's name in each language
-- p_finals     the track's final exam ids; each must be in the learner's saved progress (progress.data.completed)
-- Returns {"id", "issued_on", "revoked"}.
create or replace function public.certificate_issue(p_track_key text, p_cert_no text, p_day date, p_name text,
                                                    p_names jsonb, p_finals text[])
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  nm text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 60);
  names jsonb := '{}'::jsonb;
  done jsonb;
  cur public.certificates;
  new_id text;
  l text;
begin
  if me is null then raise exception 'certificate_issue: sign in first' using errcode = '42501'; end if;
  if p_track_key is null or char_length(p_track_key) not between 1 and 80 then raise exception 'bad track' using errcode = '22023'; end if;
  if p_cert_no is not null and p_cert_no !~ '^BRF-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$' then raise exception 'bad number' using errcode = '22023'; end if;
  if nm = '' then raise exception 'name needed' using errcode = '22023'; end if;
  if p_day is null or p_day < date '2025-01-01' or p_day > current_date + 1 then raise exception 'bad day' using errcode = '22023'; end if;
  foreach l in array array['fa', 'ps', 'en'] loop
    if jsonb_typeof(p_names -> l) = 'string' then names := names || jsonb_build_object(l, left(btrim(p_names ->> l), 120)); end if;
  end loop;

  select * into cur from public.certificates c where c.user_id = me and c.track_key = p_track_key;
  if found then
    if cur.revoked_at is null then
      update public.certificates c set learner_name = nm, track_names = case when names = '{}'::jsonb then c.track_names else names end,
             updated_at = now()
       where c.id = cur.id and (c.learner_name is distinct from nm or (names <> '{}'::jsonb and c.track_names is distinct from names));
    end if;
    return jsonb_build_object('id', cur.id, 'issued_on', cur.issued_on, 'revoked', cur.revoked_at is not null);
  end if;

  -- Earned: every final exam of the track is in the learner's saved progress.
  if p_finals is null or cardinality(p_finals) not between 1 and 30 then raise exception 'not_earned' using errcode = '22023'; end if;
  select p.data -> 'completed' into done from public.progress p where p.user_id = me;
  if done is null or jsonb_typeof(done) <> 'array' or not (done ?& p_finals) then
    raise exception 'not_earned' using errcode = '22023';
  end if;
  if (select count(*) from public.certificates c where c.user_id = me) >= 300 then raise exception 'too many' using errcode = '22023'; end if;

  for i in 1..5 loop
    new_id := public.certificate_new_id();
    begin
      insert into public.certificates (id, user_id, track_key, cert_no, learner_name, track_names, issued_on)
        values (new_id, me, p_track_key, p_cert_no, nm, names, p_day);
      return jsonb_build_object('id', new_id, 'issued_on', p_day, 'revoked', false);
    exception when unique_violation then
      -- the same track registered at the same moment from another device: answer with that one
      select * into cur from public.certificates c where c.user_id = me and c.track_key = p_track_key;
      if found then return jsonb_build_object('id', cur.id, 'issued_on', cur.issued_on, 'revoked', cur.revoked_at is not null); end if;
    end;
  end loop;
  raise exception 'could not make an id' using errcode = '55000';
end $$;

-- ---------- verify (anyone, no sign-in) ----------
create or replace function public.verify_certificate(p_id text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  k text := public.certificate_norm_id(p_id);
  c public.certificates;
  su bigint;
begin
  if k is null then return jsonb_build_object('status', 'not_found'); end if;
  select * into c from public.certificates x where x.id = k;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  su := public.barfi_super_until(c.user_id);
  return jsonb_build_object(
    'status', case when c.revoked_at is null then 'valid' else 'revoked' end,
    'id', c.id, 'name', c.learner_name, 'track', c.track_key, 'names', c.track_names,
    'issued_on', c.issued_on, 'cert_no', c.cert_no,
    'revoked_on', case when c.revoked_at is not null then (c.revoked_at at time zone 'Asia/Kabul')::date end,
    'super', coalesce(su > floor(extract(epoch from now()) * 1000), false));
end $$;

-- ---------- admin ----------
create or replace function public.admin_certificate_revoke(p_id text, p_revoke boolean default true, p_reason text default null)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  update public.certificates
     set revoked_at = case when coalesce(p_revoke, true) then coalesce(revoked_at, now()) end,
         revoked_reason = case when coalesce(p_revoke, true) then nullif(left(btrim(coalesce(p_reason, '')), 300), '') end,
         updated_at = now()
   where id = public.certificate_norm_id(p_id);
end $$;

-- ---------- Super badge ----------
-- Which of these learners (at most 300 ids) are Super right now. Signed-in learners only.
create or replace function public.super_badges(p_ids uuid[])
returns setof uuid
language sql stable security definer set search_path = '' as $$
  select u.id
    from (select distinct x as id from unnest((coalesce(p_ids, '{}'::uuid[]))[1:300]) as x where x is not null) u
   where coalesce(public.barfi_super_until(u.id) > floor(extract(epoch from now()) * 1000), false);
$$;

-- ---------- grants ----------
revoke all on function public.certificate_new_id() from public, anon, authenticated;
revoke all on function public.certificate_norm_id(text) from public, anon, authenticated;
revoke all on function public.certificate_issue(text, text, date, text, jsonb, text[]) from public, anon;
grant execute on function public.certificate_issue(text, text, date, text, jsonb, text[]) to authenticated;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;
revoke all on function public.admin_certificate_revoke(text, boolean, text) from public, anon;
grant execute on function public.admin_certificate_revoke(text, boolean, text) to authenticated;
revoke all on function public.super_badges(uuid[]) from public, anon;
grant execute on function public.super_badges(uuid[]) to authenticated;
