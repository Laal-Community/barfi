-- Barfi weeks start on SATURDAY (the Afghan week: شنبه … جمعه), not Monday (fix/server-time).
-- The app's side is src/lib/week.ts (one shared helper). Here: the league week (public.weekly_xp and the league
-- cohorts of 0009) becomes Saturday-to-Friday from now on.
--
-- ADDITIVE ONLY: no table, column or row is dropped, deleted or changed. Existing weeks stay exactly as stored
-- (under their Monday); the checks are widened to allow Saturdays, and new weeks are Saturdays.
--   * weekly_xp / league_cohorts accept a Monday (old rows) or a Saturday (new) week_start.
--   * New weekly_xp rows always get a Saturday: older apps still send the Monday of their week, so weekly_xp_guard
--     files it under the current Saturday week (by the server's clock, in Kabul).
--   * league_my_cohort / league_my_result accept a Monday or a Saturday. league_my_result reads a week from before the
--     switch under its Monday, so "how did last week end" (and next week's league) carries over.
--   * The week that is running when this is applied: learners start a Saturday week (the Saturday before today); the
--     old Monday row of this week stays and simply finishes on its own. league_finalize_weeks needs no change.
--
-- Run after 0016_server_time.sql (independent of it; either order works). Idempotent: safe to run again.
-- Undo with supabase/rollback/0017_saturday_week_rollback.sql.
-- (Numbering: branch feat/battle may also add migrations; if it takes 0017, rename this file to the next free number.)

-- The Saturday that starts the week holding p_day (Saturday 0 … Friday 6). Mirrors weekStart() in src/lib/week.ts.
create or replace function public.barfi_week_start(p_day date)
returns date
language sql immutable set search_path = '' as $$
  select p_day - ((extract(dow from p_day)::int + 1) % 7);
$$;
revoke all on function public.barfi_week_start(date) from public, anon;
grant execute on function public.barfi_week_start(date) to authenticated;

-- ---------- allow Saturday weeks (widens the checks; no row changes) ----------
alter table public.weekly_xp drop constraint if exists weekly_xp_week_start_check;
alter table public.weekly_xp add constraint weekly_xp_week_start_check check (extract(isodow from week_start) in (1, 6));
alter table public.league_cohorts drop constraint if exists league_cohorts_week_start_check;
alter table public.league_cohorts add constraint league_cohorts_week_start_check check (extract(isodow from week_start) in (1, 6));

-- ---------- new weeks are Saturdays; older apps (Monday weeks) keep working ----------
create or replace function public.weekly_xp_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and extract(isodow from new.week_start) <> 6 then
    -- An app from before the Saturday week sends the Monday of its week. It always writes the current week, so this
    -- is the current week by the server's clock, in Kabul (the learner's day for apps that don't send a time zone).
    new.week_start := public.barfi_week_start((now() at time zone 'Asia/Kabul')::date);
  end if;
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
  -- Apps from before the Saturday week ask for a Monday: the week it falls in now starts on the Saturday before.
  p_week := public.barfi_week_start(p_week);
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
  -- Apps from before the Saturday week ask for a Monday: the week it falls in now starts on the Saturday before.
  p_week := public.barfi_week_start(p_week);
  -- A week from before the switch is stored under its Monday (rows are never moved): read that one.
  if me is not null and not exists (select 1 from public.league_cohort_members m where m.user_id = me and m.week_start = p_week) then
    p_week := p_week + 2;
  end if;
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
