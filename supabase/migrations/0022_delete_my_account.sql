-- Delete my account (launch checklist, Dec 2026): a signed-in learner deletes their own Barfi account and data from
-- inside the app (Profile → Account → «حذف حساب و معلومات من»), instead of having to write an email.
--
-- public.delete_my_account() removes the caller's row in auth.users. Every Barfi table that holds a learner's data
-- references auth.users ON DELETE CASCADE (progress, profiles, weekly_xp, purchases, entitlements, friend_streaks,
-- lesson_days, invite_codes, device_marks, referrals, nudges, league_cohort_members, push_tokens, follows,
-- feed_events, feed_reactions, tutor_sessions, tutor_vocab, tutor_usage), so all of it goes in the same transaction.
-- Two tables only lose the link (ON DELETE SET NULL): referral_link_claims.consumed_by and client_errors.user_id
-- (anonymous crash reports). Supabase also removes the account's identities and sessions with the auth.users row.
-- Rows keyed by email instead of user id:
--   * super_members of kind 'gift' (Super given for free by an admin) are deleted;
--   * super_members of kind 'paid' are KEPT: they are the record of a payment made by mobile credit outside the app
--     (amount, date), the only purchase record Barfi has for it. The privacy policy says so.
--   * an admin (public.admins) cannot delete their own account here: they are asked to be removed as admin first,
--     so the app can never be left without an admin (see 0015_protect_first_admin.sql).
--
-- Not applied by this PR. Run it in the Supabase SQL Editor (project nrtferunhimpklnshqtk) before releasing the app
-- version that shows the button; until then the button answers "not available yet" and points to the support email.
-- Idempotent. Undo: drop function public.delete_my_account();
-- After running it, check once with a throwaway account that the function can delete from auth.users (it runs as
-- its owner, the postgres role, which has DELETE on auth.users in Supabase projects).

create or replace function public.delete_my_account()
returns jsonb
language plpgsql volatile security definer
set search_path = public, auth, pg_temp
as $$
declare
  me uuid := auth.uid();
  my_email text;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select lower(u.email) into my_email from auth.users u where u.id = me;
  if my_email is not null and exists (select 1 from public.admins a where a.email = my_email) then
    raise exception 'admins must be removed as admin before deleting their account' using errcode = 'P0001';
  end if;
  if my_email is not null then
    delete from public.super_members s where s.email = my_email and s.kind = 'gift';
  end if;
  delete from auth.users u where u.id = me;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
