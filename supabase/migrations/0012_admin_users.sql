-- Barfi admin page: every learner with their plan, and daily activity for the growth charts.
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0011_referral_links.sql.
-- Safe to run again: it only creates or replaces functions. It changes no table, policy or auth setting.
--
-- Security (the same rules as 0005_admin.sql):
--   * Both functions are SECURITY DEFINER and raise 42501 unless public.is_admin() says the caller is an admin.
--   * search_path is pinned; EXECUTE is revoked from public/anon and granted to authenticated only.
--   * Nothing here writes. Plans are read from public.entitlements: Plus while plus_until is in the future,
--     otherwise free (today every learner is on the free plan).

-- ---------- every learner, newest first ----------
create or replace function public.admin_users()
returns table (
  id              uuid,
  email           text,
  display_name    text,
  username        text,
  plan            text,
  plus_until      timestamptz,
  level           int,
  total_xp        int,
  streak          int,
  created_at      timestamptz,
  last_sign_in_at timestamptz,
  provider        text,
  lessons_30d     int,
  last_lesson     date
)
language plpgsql stable security definer
set search_path = public, auth, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  return query
    select u.id,
           u.email::text,
           coalesce(p.display_name, '')::text,
           p.username::text,
           (case when e.plus_until is not null and e.plus_until > now() then 'plus' else 'free' end)::text,
           e.plus_until,
           coalesce(p.level, 1)::int,
           coalesce(p.total_xp, 0)::int,
           coalesce(p.streak, 0)::int,
           u.created_at,
           u.last_sign_in_at,
           coalesce(u.raw_app_meta_data ->> 'provider', 'email')::text,
           (select count(*)::int from public.lesson_days d where d.user_id = u.id and d.day > current_date - 30),
           (select max(d.day) from public.lesson_days d where d.user_id = u.id)
      from auth.users u
      left join public.profiles p on p.id = u.id
      left join public.entitlements e on e.user_id = u.id
     order by u.created_at desc
     limit 20000;
end;
$$;

-- ---------- learners who finished a lesson, per day, for the last p_days days (1 to 730) ----------
create or replace function public.admin_activity(p_days int default 90)
returns table (day date, learners int)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  n int := least(greatest(coalesce(p_days, 90), 1), 730);
begin
  if not public.is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  return query
    select g.day::date, coalesce(count(d.user_id), 0)::int
      from generate_series(current_date - (n - 1), current_date, interval '1 day') as g(day)
      left join public.lesson_days d on d.day = g.day::date
     group by g.day
     order by g.day;
end;
$$;

revoke all on function public.admin_users()        from public, anon;
revoke all on function public.admin_activity(int)  from public, anon;
grant execute on function public.admin_users()       to authenticated;
grant execute on function public.admin_activity(int) to authenticated;
