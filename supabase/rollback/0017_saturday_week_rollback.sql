-- Undo 0017_saturday_week.sql: puts back the original weekly_xp_guard (0002), league_my_cohort and league_my_result
-- (0009), so new weeks start on Monday again. Nothing is deleted: rows written under Saturday weeks stay, and so do
-- the widened checks (Monday or Saturday), which they need. Run in the Supabase SQL editor only if the Saturday week
-- has to be undone, together with an app version that counts Monday weeks (from before fix/server-time).

create or replace function public.weekly_xp_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.week_start < (current_date - 8) or new.week_start > (current_date + 2) then
    raise exception 'week_start out of range';
  end if;
  if tg_op = 'INSERT' then
    -- An upsert onto an existing row is clamped by the UPDATE branch instead (it sees the old value).
    if not exists (select 1 from public.weekly_xp w where w.user_id = new.user_id and w.week_start = new.week_start) then
      new.xp := least(greatest(new.xp, 0), 1500);
    end if;
  else
    new.xp := least(greatest(new.xp, old.xp), old.xp + 1500);
    new.league := old.league;
    new.user_id := old.user_id;
    new.week_start := old.week_start;
  end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.league_my_cohort(p_week date)
returns table (cohort_id uuid, user_id uuid, xp int, display_name text, avatar jsonb, level int)
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  cid uuid;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_week is null or p_week < current_date - 8 or p_week > current_date + 2 then raise exception 'invalid week' using errcode = '22023'; end if;
  cid := public.league_place(me, p_week);
  if cid is null then return; end if;
  return query
  select cid, m.user_id, coalesce(w.xp, 0), coalesce(p.display_name, ''), p.avatar, coalesce(p.level, 1)
    from public.league_cohort_members m
    left join public.weekly_xp w on w.user_id = m.user_id and w.week_start = m.week_start
    left join public.profiles p on p.id = m.user_id
   where m.cohort_id = cid
   order by coalesce(w.xp, 0) desc, m.user_id;
end;
$$;

create or replace function public.league_my_result(p_week date)
returns table (league text, rank int, size int, xp int, move text, next_league text)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return query
  with mine as (
    select m.cohort_id from public.league_cohort_members m where m.user_id = me and m.week_start = p_week
  ), ranked as (
    select m.user_id, coalesce(w.xp, 0) as xp, c.league,
           row_number() over (order by coalesce(w.xp, 0) desc, m.user_id)::int as rk,
           count(*) over ()::int as n
      from public.league_cohort_members m
      join mine on mine.cohort_id = m.cohort_id
      join public.league_cohorts c on c.id = m.cohort_id
      left join public.weekly_xp w on w.user_id = m.user_id and w.week_start = m.week_start
  )
  select r.league, r.rk, r.n, r.xp, public.league_cohort_move(r.rk, r.n, r.league, r.xp),
         public.league_next(r.league, public.league_cohort_move(r.rk, r.n, r.league, r.xp))
    from ranked r where r.user_id = me;
end;
$$;
