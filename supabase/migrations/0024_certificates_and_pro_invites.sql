-- Fewer, bigger certificates that unlock with 2 invited friends, and the pro invite link (3 friends = one free month of
-- Super Barfi for the inviter).
-- Run once in the Supabase SQL editor AFTER 0023_certificate_verification.sql (0022 is taken by an open branch; the
-- numbers only order the files). Needs 0008 (invites, referrals), 0011 (invite links), 0020 (barfi_super_until) and
-- 0023 (certificates). Idempotent: safe to run again. Undo with supabase/rollback/0024_certificates_and_pro_invites_rollback.sql.
--
-- What it changes:
--   * public.certificate_track_eligible(key)  THE server rule for which tracks give a certificate (mirrored in the app
--                                              by src/share/certRules.ts, a test checks both agree on every track):
--                                                - language courses (en, de, tr): a whole CEFR level from A2 up
--                                                  (A2, B1, B2, C1, C2) and English cursive handwriting (a whole sub-course);
--                                                  never A0 or A1;
--                                                - software engineering (code): each whole sub-course.
--   * DELETES every row of public.certificates whose track is no longer eligible (English A0/A1, German A0/A1,
--     Turkish A0/A1, and any other key the rule rejects). Their /verify links then answer "not found". Rows of eligible
--     tracks stay and are marked before_invites = true: certificates learners already had stay theirs without invites.
--   * public.certificate_issue(...) (replaced): a NEW certificate also needs an eligible track ('not_eligible') and at
--     least 2 successful invites ('locked'). A certificate that is already registered is answered as before.
--   * public.referrals.via   'normal' or 'pro': which link the friend joined with (rows before this migration: 'normal').
--   * public.pro_invite_codes   one pro invite code per learner, same 6-character format as the normal code and never
--                               equal to any normal code (both tables check each other), so the pro link is simply
--                               https://barfiaf.vercel.app/i/<PRO CODE> and every app version, the invite page and the
--                               deferred-install flow already handle it.
--   * public.buddy_accept / buddy_preview / referral_link_open (replaced): also accept a pro code; buddy_accept records
--     via = 'pro'. The referral rules of 0008 stay (no self-invite, same-device and caps) and "new accounts only" is
--     stricter: a referral (normal or pro: certificates, the pro 3 and the 200 gems all come from it) is made only for a
--     learner whose account was created AFTER they opened the invite link or code (10 minutes' grace), within 7 days,
--     and whose app did not already know them (signed in, or with progress, when the link was opened: p_existing).
--     The app sends how many seconds ago the link was opened (p_opened_ago; the deferred-install flow sends the age of
--     its referral_link_claims row); with no value the open time is now. Accepting still makes the two study buddies.
--     buddy_accept(text, text) is replaced by buddy_accept(text, text, integer, boolean); older apps calling it with
--     p_code and p_device still reach it (the new arguments have defaults).
--   * public.referral_counted(inviter)   whether accepting that inviter's code made a referral for the signed-in
--     learner, so the app can tell an existing learner that the invite is for new learners only.
--   * public.pro_invite_rewards   one row per learner who got the free month (once per learner, ever).
--     A trigger on public.referrals grants it when the inviter's 3rd pro referral is rewarded (the friend finished their
--     first lesson; both still get the normal 200 gems from referral_claim). The month starts now, or at the end of the
--     Super the learner already has. The INVITED friends get no Super.
--   * public.barfi_super_until(u) (replaced): also counts pro_invite_rewards.super_until.
--   * public.invite_status(device)   the signed-in learner's invites: successful invites (normal + pro, for the
--     certificate unlock), the certificates kept from before, their pro code (made on first call) and pro progress.
--
-- Successful invite = public.referrals row with status 'rewarded' (the friend signed up with the link and finished a
-- first lesson). Pending or blocked referrals never count.

-- ---------- the certificate rule ----------
create or replace function public.certificate_track_eligible(p_key text)
returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
       p_key ~ '^en:((a2|b1|b2|c1|c2)-[0-9]+|cursive)$'
    or p_key ~ '^(de:de|tr:tr)-(a2|b1|b2|c1|c2)-[0-9]+$'
    or p_key ~ '^code:[a-z0-9][a-z0-9-]{0,40}$', false);
$$;

-- ---------- certificates kept from before; ineligible ones removed ----------
do $$ begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'certificates' and column_name = 'before_invites') then
    alter table public.certificates add column before_invites boolean not null default false;
    delete from public.certificates c where not public.certificate_track_eligible(c.track_key);
    update public.certificates c set before_invites = true;
  end if;
end $$;
-- Running the file again never brings an ineligible row back.
delete from public.certificates c where not public.certificate_track_eligible(c.track_key);

-- ---------- which link a friend joined with ----------
alter table public.referrals add column if not exists via text not null default 'normal';
do $$ begin
  alter table public.referrals add constraint referrals_via_check check (via in ('normal', 'pro'));
exception when duplicate_object then null; end $$;
create index if not exists referrals_inviter_via_idx on public.referrals (inviter_id, via, status);

-- ---------- pro invite codes ----------
create table if not exists public.pro_invite_codes (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  code       text not null unique check (code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$'),
  created_at timestamptz not null default now()
);
alter table public.pro_invite_codes enable row level security;
revoke all on table public.pro_invite_codes from anon, authenticated, public;
grant select on table public.pro_invite_codes to authenticated;
drop policy if exists "pro_invite_codes_select_own" on public.pro_invite_codes;
create policy "pro_invite_codes_select_own" on public.pro_invite_codes for select to authenticated using ((select auth.uid()) = user_id);

-- A normal code never equals a pro code and the other way round (a clash raises unique_violation, which both code
-- makers already catch and retry).
create or replace function public.invite_code_no_clash()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (tg_table_name = 'invite_codes' and exists (select 1 from public.pro_invite_codes p where p.code = new.code))
     or (tg_table_name = 'pro_invite_codes' and exists (select 1 from public.invite_codes i where i.code = new.code)) then
    raise exception 'invite code taken' using errcode = '23505';
  end if;
  return new;
end $$;
drop trigger if exists invite_codes_no_clash on public.invite_codes;
create trigger invite_codes_no_clash before insert or update of code on public.invite_codes
  for each row execute function public.invite_code_no_clash();
drop trigger if exists pro_invite_codes_no_clash on public.pro_invite_codes;
create trigger pro_invite_codes_no_clash before insert or update of code on public.pro_invite_codes
  for each row execute function public.invite_code_no_clash();

-- The owner of a normal or pro code, and which kind it is.
create or replace function public.invite_code_owner(p_code text, out owner uuid, out via text)
language sql stable security definer set search_path = public, pg_temp as $$
  select x.user_id, x.via from (
    select i.user_id, 'normal'::text as via from public.invite_codes i where i.code = upper(btrim(coalesce(p_code, '')))
    union all
    select p.user_id, 'pro'::text from public.pro_invite_codes p where p.code = upper(btrim(coalesce(p_code, '')))
  ) x limit 1;
$$;

-- The learner's own pro code (made on first call).
create or replace function public.pro_invite_my_code(p_device text default null)
returns text
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  c text;
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  b bytea;
  tries int := 0;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  perform public.buddy_note_device(me, p_device);
  select p.code into c from public.pro_invite_codes p where p.user_id = me;
  if c is not null then return c; end if;
  loop
    tries := tries + 1;
    b := extensions.gen_random_bytes(6);
    c := '';
    for k in 0..5 loop c := c || substr(alphabet, 1 + (get_byte(b, k) % 31), 1); end loop;
    begin
      insert into public.pro_invite_codes (user_id, code) values (me, c);
      return c;
    exception when unique_violation then
      select p.code into c from public.pro_invite_codes p where p.user_id = me;
      if c is not null then return c; end if;
      if tries > 8 then raise; end if;
    end;
  end loop;
end $$;

-- ---------- 0008 / 0011 functions that now also take a pro code ----------
create or replace function public.buddy_preview(p_code text)
returns table (id uuid, display_name text, username text, avatar jsonb, level int, is_me boolean, already_friends boolean)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select o.owner, coalesce(p.display_name, ''), p.username, p.avatar, coalesce(p.level, 1),
         o.owner = auth.uid(), public.buddy_are_friends(o.owner, auth.uid())
    from public.invite_code_owner(p_code) o left join public.profiles p on p.id = o.owner
   where auth.uid() is not null and o.owner is not null
   limit 1;
$$;

drop function if exists public.buddy_accept(text, text);
create or replace function public.buddy_accept(p_code text, p_device text default null, p_opened_ago integer default null, p_existing boolean default false)
returns uuid
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  inviter uuid;
  kind text;
  me_created timestamptz;
  inviter_created timestamptz;
  -- When the invite was opened: at most 7 days back, never in the future; no value = now (a code typed in the app).
  opened_at timestamptz := now() - make_interval(secs => least(greatest(coalesce(p_opened_ago, 0), 0), 7 * 24 * 3600));
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select o.owner, o.via into inviter, kind from public.invite_code_owner(p_code) o;
  if inviter is null then raise exception 'no such code' using errcode = 'P0001', hint = 'invalid'; end if;
  if inviter = me then raise exception 'own code' using errcode = 'P0001', hint = 'self'; end if;
  perform public.buddy_note_device(me, p_device);
  insert into public.follows (follower_id, followee_id) values (me, inviter) on conflict do nothing;
  insert into public.follows (follower_id, followee_id) values (inviter, me) on conflict do nothing;
  -- A referral: only for a genuinely new account (made after the invite was opened, not known to the app before), once
  -- per invitee ever, and never back to someone the invitee invited.
  select u.created_at into me_created from auth.users u where u.id = me;
  select u.created_at into inviter_created from auth.users u where u.id = inviter;
  if not coalesce(p_existing, false)
     and me_created >= opened_at - interval '10 minutes'
     and me_created > now() - interval '7 days' and me_created > inviter_created
     and not exists (select 1 from public.referrals r where r.invitee_id = inviter and r.inviter_id = me) then
    insert into public.referrals (invitee_id, inviter_id, via) values (me, inviter, coalesce(kind, 'normal')) on conflict (invitee_id) do nothing;
  end if;
  return inviter;
end;
$$;

-- Did accepting this inviter's code make a referral for me? (False for an existing account: the app then says the
-- invite is for new learners only.)
create or replace function public.referral_counted(p_inviter uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1 from public.referrals x where x.invitee_id = auth.uid() and x.inviter_id = p_inviter and x.status <> 'blocked');
$$;

create or replace function public.referral_link_open(p_code text, p_token text, p_hint jsonb default '{}'::jsonb)
returns boolean
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  c text := upper(btrim(coalesce(p_code, '')));
  ip text := public.referral_ip_hash();
begin
  if ip is null or p_token is null or p_token !~ '^[0-9a-f]{32}$' then return false; end if;
  if (select o.owner from public.invite_code_owner(c) o) is null then return false; end if;
  if (select count(*) from public.referral_link_claims x where x.ip_hash = ip and x.created_at > now() - interval '1 hour') >= 30 then
    return false;
  end if;
  insert into public.referral_link_claims (token, code, ip_hash, hint)
  values (p_token, c, ip, public.referral_clean_hint(p_hint))
  on conflict (token) do nothing;
  delete from public.referral_link_claims x
   where x.ctid in (select y.ctid from public.referral_link_claims y where y.created_at < now() - interval '7 days' limit 200);
  return true;
end;
$$;

-- ---------- the free month of Super ----------
create table if not exists public.pro_invite_rewards (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  granted_at  timestamptz not null default now(),
  super_from  timestamptz not null,
  super_until timestamptz not null,
  check (super_until > super_from)
);
alter table public.pro_invite_rewards enable row level security;
revoke all on table public.pro_invite_rewards from anon, authenticated, public;

-- The one Super status (0020), now also counting the free month.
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
    union all
    select floor(extract(epoch from r.super_until) * 1000)::bigint
      from public.pro_invite_rewards r where r.user_id = p_user
  )
  select max(ms) from g;
$$;

-- Grant the month when the learner has 3 rewarded pro referrals and never got it. Returns true when granted now.
create or replace function public.pro_invite_grant(p_user uuid)
returns boolean
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  n int;
  cur bigint;
  start timestamptz;
begin
  if p_user is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('pro-invite:' || p_user::text, 0));
  if exists (select 1 from public.pro_invite_rewards r where r.user_id = p_user) then return false; end if;
  select count(*) into n from public.referrals x where x.inviter_id = p_user and x.via = 'pro' and x.status = 'rewarded';
  if n < 3 then return false; end if;
  cur := public.barfi_super_until(p_user);
  start := now();
  -- Extends Super the learner already has (bought or given), unless it has no end.
  if cur is not null and cur < 253402300799000 and to_timestamp(cur / 1000.0) > start then start := to_timestamp(cur / 1000.0); end if;
  insert into public.pro_invite_rewards (user_id, super_from, super_until) values (p_user, start, start + interval '1 month')
  on conflict (user_id) do nothing;
  return found;
end $$;

create or replace function public.referrals_pro_reward()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.pro_invite_grant(new.inviter_id);
  return new;
end $$;
drop trigger if exists referrals_pro_reward on public.referrals;
create trigger referrals_pro_reward after update of status on public.referrals
  for each row when (new.status = 'rewarded' and old.status is distinct from 'rewarded' and new.via = 'pro')
  execute function public.referrals_pro_reward();

-- ---------- the learner's invite status ----------
-- {"invites": n (rewarded, normal + pro), "cert_needed": 2, "cert_unlocked": bool, "kept": [track keys],
--  "pro_code": "XXXXXX", "pro_count": n (rewarded pro), "pro_pending": n (joined with the pro link, first lesson not
--  done yet), "pro_needed": 3, "pro_claimed": bool, "pro_until": ms or null}
create or replace function public.invite_status(p_device text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  inv int;
  pro int;
  pend int;
  code text;
  rw public.pro_invite_rewards;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  code := public.pro_invite_my_code(p_device);
  perform public.pro_invite_grant(me); -- in case the trigger was missed (a referral rewarded before this migration)
  select count(*) filter (where x.status = 'rewarded'), count(*) filter (where x.status = 'rewarded' and x.via = 'pro'),
         count(*) filter (where x.status = 'pending' and x.via = 'pro')
    into inv, pro, pend from public.referrals x where x.inviter_id = me;
  select * into rw from public.pro_invite_rewards r where r.user_id = me;
  return jsonb_build_object(
    'invites', inv, 'cert_needed', 2, 'cert_unlocked', inv >= 2,
    'kept', coalesce((select jsonb_agg(c.track_key order by c.track_key) from public.certificates c
                       where c.user_id = me and c.before_invites and c.revoked_at is null), '[]'::jsonb),
    'pro_code', code, 'pro_count', pro, 'pro_pending', pend, 'pro_needed', 3,
    'pro_claimed', rw.user_id is not null,
    'pro_until', case when rw.user_id is not null then floor(extract(epoch from rw.super_until) * 1000)::bigint end);
end $$;

-- ---------- certificate_issue (0023) with the new rule and the invite unlock ----------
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
  if not public.certificate_track_eligible(p_track_key) then raise exception 'not_eligible' using errcode = '22023'; end if;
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
  -- Unlocked: at least 2 friends joined with the learner's invite links (normal or pro) and finished a first lesson.
  if (select count(*) from public.referrals x where x.inviter_id = me and x.status = 'rewarded') < 2 then
    raise exception 'locked' using errcode = '22023';
  end if;
  if (select count(*) from public.certificates c where c.user_id = me) >= 300 then raise exception 'too many' using errcode = '22023'; end if;

  for i in 1..5 loop
    new_id := public.certificate_new_id();
    begin
      insert into public.certificates (id, user_id, track_key, cert_no, learner_name, track_names, issued_on)
        values (new_id, me, p_track_key, p_cert_no, nm, names, p_day);
      return jsonb_build_object('id', new_id, 'issued_on', p_day, 'revoked', false);
    exception when unique_violation then
      select * into cur from public.certificates c where c.user_id = me and c.track_key = p_track_key;
      if found then return jsonb_build_object('id', cur.id, 'issued_on', cur.issued_on, 'revoked', cur.revoked_at is not null); end if;
    end;
  end loop;
  raise exception 'could not make an id' using errcode = '55000';
end $$;

-- ---------- grants ----------
revoke all on function public.certificate_track_eligible(text) from public, anon, authenticated;
revoke all on function public.invite_code_no_clash() from public, anon, authenticated;
revoke all on function public.invite_code_owner(text) from public, anon, authenticated;
revoke all on function public.pro_invite_my_code(text) from public, anon;
grant execute on function public.pro_invite_my_code(text) to authenticated;
revoke all on function public.pro_invite_grant(uuid) from public, anon, authenticated;
revoke all on function public.referrals_pro_reward() from public, anon, authenticated;
revoke all on function public.invite_status(text) from public, anon;
grant execute on function public.invite_status(text) to authenticated;
revoke all on function public.barfi_super_until(uuid) from public, anon, authenticated;
grant execute on function public.barfi_super_until(uuid) to service_role;
revoke all on function public.certificate_issue(text, text, date, text, jsonb, text[]) from public, anon;
grant execute on function public.certificate_issue(text, text, date, text, jsonb, text[]) to authenticated;
revoke all on function public.buddy_preview(text) from public, anon;
grant execute on function public.buddy_preview(text) to authenticated;
revoke all on function public.buddy_accept(text, text, integer, boolean) from public, anon;
grant execute on function public.buddy_accept(text, text, integer, boolean) to authenticated;
revoke all on function public.referral_counted(uuid) from public, anon;
grant execute on function public.referral_counted(uuid) to authenticated;
revoke all on function public.referral_link_open(text, text, jsonb) from public;
grant execute on function public.referral_link_open(text, text, jsonb) to anon, authenticated;
