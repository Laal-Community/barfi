-- Undo 0024_certificates_and_pro_invites.sql. Run in the Supabase SQL editor only if needed.
-- * Puts back buddy_preview, buddy_accept (0008), referral_link_open (0011), barfi_super_until (0020) and
--   certificate_issue (0023) exactly as they were.
-- * DELETES the pro invite codes and the free Super months granted by pro invites (public.pro_invite_rewards): learners
--   who got the month lose it at once. Note who they are first if needed:  select * from public.pro_invite_rewards;
-- * Drops public.referrals.via (which link each friend used) and public.certificates.before_invites.
-- * Certificates deleted by 0024 (A0/A1 and other ineligible tracks) can NOT be brought back by this file: they were
--   deleted. Learners can register them again from the app only if the app's rule allows it again.
drop trigger if exists referrals_pro_reward on public.referrals;
drop trigger if exists invite_codes_no_clash on public.invite_codes;

-- buddy_preview as in 0008_study_buddies.sql
create or replace function public.buddy_preview(p_code text)
returns table (id uuid, display_name text, username text, avatar jsonb, level int, is_me boolean, already_friends boolean)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select i.user_id, coalesce(p.display_name, ''), p.username, p.avatar, coalesce(p.level, 1),
         i.user_id = auth.uid(), public.buddy_are_friends(i.user_id, auth.uid())
    from public.invite_codes i left join public.profiles p on p.id = i.user_id
   where auth.uid() is not null and i.code = upper(btrim(coalesce(p_code, '')))
   limit 1;
$$;

-- buddy_accept as in 0008_study_buddies.sql (0024's 4-argument version and referral_counted go)
drop function if exists public.buddy_accept(text, text, integer, boolean);
drop function if exists public.referral_counted(uuid);
create or replace function public.buddy_accept(p_code text, p_device text default null)
returns uuid
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  inviter uuid;
  me_created timestamptz;
  inviter_created timestamptz;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select i.user_id into inviter from public.invite_codes i where i.code = upper(btrim(coalesce(p_code, '')));
  if inviter is null then raise exception 'no such code' using errcode = 'P0001', hint = 'invalid'; end if;
  if inviter = me then raise exception 'own code' using errcode = 'P0001', hint = 'self'; end if;
  perform public.buddy_note_device(me, p_device);
  insert into public.follows (follower_id, followee_id) values (me, inviter) on conflict do nothing;
  insert into public.follows (follower_id, followee_id) values (inviter, me) on conflict do nothing;
  -- A referral: only for a new account, once per invitee ever, and never back to someone the invitee invited.
  select u.created_at into me_created from auth.users u where u.id = me;
  select u.created_at into inviter_created from auth.users u where u.id = inviter;
  if me_created > now() - interval '7 days' and me_created > inviter_created
     and not exists (select 1 from public.referrals r where r.invitee_id = inviter and r.inviter_id = me) then
    insert into public.referrals (invitee_id, inviter_id) values (me, inviter) on conflict (invitee_id) do nothing;
  end if;
  return inviter;
end;
$$;

-- referral_link_open as in 0011_referral_links.sql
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
  if not exists (select 1 from public.invite_codes i where i.code = c) then return false; end if;
  if (select count(*) from public.referral_link_claims x where x.ip_hash = ip and x.created_at > now() - interval '1 hour') >= 30 then
    return false;
  end if;
  insert into public.referral_link_claims (token, code, ip_hash, hint)
  values (p_token, c, ip, public.referral_clean_hint(p_hint))
  on conflict (token) do nothing;
  -- Housekeeping: old claims go.
  delete from public.referral_link_claims x
   where x.ctid in (select y.ctid from public.referral_link_claims y where y.created_at < now() - interval '7 days' limit 200);
  return true;
end;
$$;

-- barfi_super_until as in 0020_super_barfi.sql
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

-- certificate_issue as in 0023_certificate_verification.sql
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

drop function if exists public.invite_status(text);
drop function if exists public.referrals_pro_reward();
drop function if exists public.pro_invite_grant(uuid);
drop function if exists public.pro_invite_my_code(text);
drop function if exists public.invite_code_owner(text);
drop table if exists public.pro_invite_rewards;
drop table if exists public.pro_invite_codes;
drop function if exists public.invite_code_no_clash();
drop index if exists public.referrals_inviter_via_idx;
alter table public.referrals drop constraint if exists referrals_via_check;
alter table public.referrals drop column if exists via;
alter table public.certificates drop column if exists before_invites;
drop function if exists public.certificate_track_eligible(text);

revoke all on function public.buddy_preview(text) from public, anon;
grant execute on function public.buddy_preview(text) to authenticated;
revoke all on function public.buddy_accept(text, text) from public, anon;
grant execute on function public.buddy_accept(text, text) to authenticated;
revoke all on function public.referral_link_open(text, text, jsonb) from public;
grant execute on function public.referral_link_open(text, text, jsonb) to anon, authenticated;
revoke all on function public.barfi_super_until(uuid) from public, anon, authenticated;
grant execute on function public.barfi_super_until(uuid) to service_role;
revoke all on function public.certificate_issue(text, text, date, text, jsonb, text[]) from public, anon;
grant execute on function public.certificate_issue(text, text, date, text, jsonb, text[]) to authenticated;
