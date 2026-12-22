-- Barfi server-trusted time (fix/server-time). Changing the phone's clock must never grant a new streak day, refill
-- energy or open a new day's quests. The app now keeps its own clock pinned to the server (src/lib/clock.ts); this
-- migration is the server's side:
--
--   * public.server_now()            the server's time (ms) for the app's clock, signed in or not.
--   * public.progress_clock(...)     signed in: the time plus an "anchor" the server remembers, and a check of runs
--                                    finished offline: each is placed in time from the phone's monotonic counter
--                                    (never from a timestamp the phone sent) and its day is recorded as verified.
--   * trigger progress_time_guard    on every save of public.progress: removes what a future date granted, recomputes
--                                    the streak from verified days, and caps energy at what could have come back
--                                    since the last save. When nothing was tampered with, the save is unchanged.
--
-- Reuses public.progress (new columns below); no new tables. Idempotent: safe to run again.
-- Run after 0015_protect_first_admin.sql. Undo with supabase/rollback/0016_server_time_rollback.sql.
-- (Numbering: branch feat/battle may also add migrations; if it takes 0016, rename this file to the next free number.
-- Nothing in it depends on its number.)
--
-- The day is the learner's local day in their time zone (sent by the app; Asia/Kabul when unknown), as the app has
-- always counted it, but taken at the SERVER's time. Rows saved by an older app (no "clock" in the data) keep the old,
-- lenient rules except that no day after today can count.

-- ---------- columns on the existing progress table ----------
alter table public.progress add column if not exists tz text not null default 'Asia/Kabul';
alter table public.progress add column if not exists tz_prev text;
alter table public.progress add column if not exists tz_changed_at timestamptz;
alter table public.progress add column if not exists verified_days date[] not null default '{}';
alter table public.progress add column if not exists checked_runs text[] not null default '{}';
alter table public.progress add column if not exists clock_anchors jsonb not null default '[]'::jsonb;
alter table public.progress add column if not exists server_seen_at timestamptz;

-- The app may write only its own data; the time columns are the server's (the trigger enforces it as well).
revoke insert, update on public.progress from authenticated;
grant select on public.progress to authenticated;
grant insert (user_id, data, updated_at) on public.progress to authenticated;
grant update (user_id, data, updated_at) on public.progress to authenticated;

-- ---------- rules (mirror src/lib/streak.ts and src/lib/energy.ts; keep them in sync) ----------
create or replace function public.barfi_streak_advance(p_count int, p_last date, p_freezes int, p_day date,
  out count int, out last date, out freezes int)
language plpgsql immutable set search_path = '' as $$
declare
  diff int;
begin
  if p_last is not null and p_last = p_day then
    count := p_count; last := p_last; freezes := p_freezes; return;
  end if;
  count := 1; freezes := coalesce(p_freezes, 0);
  if p_last is not null then
    diff := p_day - p_last;
    if diff = 1 then count := coalesce(p_count, 0) + 1;
    elsif diff > 1 and diff - 1 <= freezes then count := coalesce(p_count, 0) + 1; freezes := freezes - (diff - 1);
    end if;
  end if;
  if count % 7 = 0 then freezes := greatest(freezes, 1); end if;
  freezes := least(5, greatest(0, freezes));
  last := p_day;
end $$;

-- Energy after regeneration: +1 every 12 minutes below 30 (6 h for 0 → 30); above 30 (combo bonus) it stays.
create or replace function public.barfi_energy_at(p_value int, p_at bigint, p_now bigint)
returns int
language sql immutable set search_path = '' as $$
  select case when p_value >= 30 then least(p_value, 35)
              else least(30, greatest(0, p_value) + greatest(0, floor((p_now - least(p_at, p_now)) / 720000.0))::int) end;
$$;

-- The learner's day now: in their time zone, and for 24 hours after a time-zone change the earlier of the old and the
-- new zone's day (moving the phone east can't open tomorrow early).
create or replace function public.barfi_today(p_tz text, p_prev text, p_changed timestamptz, p_now timestamptz)
returns date
language plpgsql stable set search_path = '' as $$
declare
  d date := (p_now at time zone coalesce(p_tz, 'Asia/Kabul'))::date;
begin
  if p_prev is not null and p_changed is not null and p_changed > p_now - interval '24 hours' then
    d := least(d, (p_now at time zone p_prev)::date);
  end if;
  return d;
end $$;

-- A time zone name Postgres knows, or null.
create or replace function public.barfi_valid_tz(p_tz text)
returns text
language plpgsql stable set search_path = '' as $$
begin
  if p_tz is null or length(p_tz) > 64 or p_tz !~ '^[A-Za-z0-9_+\-/]+$' then return null; end if;
  perform now() at time zone p_tz;
  return p_tz;
exception when others then return null;
end $$;

create or replace function public.server_now()
returns bigint
language sql stable set search_path = '' as $$
  select floor(extract(epoch from now()) * 1000)::bigint;
$$;

-- ---------- the guard on every save ----------
create or replace function public.progress_time_guard()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  t       timestamptz := now();
  now_ms  bigint := floor(extract(epoch from now()) * 1000)::bigint;
  srv     boolean := coalesce(current_setting('barfi.server_clock', true), '') = 'on';
  d       jsonb := new.data;
  o       jsonb;
  ctz     text;
  tdy     date;
  modern  boolean;
  tampered boolean := false;
  k       text;
  v       jsonb;
  fut_xp  bigint := 0;
  -- streak
  ol date; oc int; ofz int; nl date; nc int; nfz int;
  s_count int; s_last date; s_fz int;
  vd date;
  allowed int;
  r record;
  cs date;
  -- energy
  oe int; oa bigint; ne int; na bigint; bound int;
begin
  if tg_op = 'UPDATE' then o := old.data; end if;

  -- Only the server's own functions (progress_clock) change the time columns.
  if not srv then
    if tg_op = 'UPDATE' then
      new.tz := old.tz; new.tz_prev := old.tz_prev; new.tz_changed_at := old.tz_changed_at;
      new.verified_days := old.verified_days; new.checked_runs := old.checked_runs; new.clock_anchors := old.clock_anchors;
    else
      new.tz := 'Asia/Kabul'; new.tz_prev := null; new.tz_changed_at := null;
      new.verified_days := '{}'; new.checked_runs := '{}'; new.clock_anchors := '[]'::jsonb;
    end if;
  end if;
  new.updated_at := t;
  new.server_seen_at := t;
  if tg_op = 'UPDATE' and srv and new.data is not distinct from old.data then return new; end if;
  -- An upsert onto an existing row: the UPDATE that follows checks it against the saved row (it sees the old data).
  if tg_op = 'INSERT' and exists (select 1 from public.progress p where p.user_id = new.user_id) then return new; end if;
  if d is null or jsonb_typeof(d) <> 'object' then return new; end if;

  -- The app sends {"clock": {"tz": "<IANA zone>"}} with each save (older apps don't: "legacy" rules).
  modern := jsonb_typeof(d->'clock') = 'object';
  ctz := public.barfi_valid_tz(d->'clock'->>'tz');
  if ctz is not null and ctz is distinct from new.tz then
    new.tz_prev := new.tz; new.tz := ctz; new.tz_changed_at := t;
  end if;
  d := d - 'clock';
  tdy := public.barfi_today(new.tz, new.tz_prev, new.tz_changed_at, t);

  -- 1. Nothing can be dated after today: XP history, study time, today's XP, daily quests, weekly challenges.
  if jsonb_typeof(d->'history') = 'object' then
    for k, v in select * from jsonb_each(d->'history') loop
      if k > tdy::text then
        fut_xp := fut_xp + greatest(0, coalesce((case when jsonb_typeof(v) = 'number' then v::text end)::numeric, 0))::bigint;
        d := d #- array['history', k];
        tampered := true;
      end if;
    end loop;
    if fut_xp > 0 and jsonb_typeof(d->'xp') = 'number' then
      d := jsonb_set(d, '{xp}', to_jsonb(greatest(0, floor((d->>'xp')::numeric)::bigint - fut_xp,
                                                  least(floor((d->>'xp')::numeric)::bigint, coalesce(floor((o->>'xp')::numeric)::bigint, 0)))));
    end if;
  end if;
  if jsonb_typeof(d->'studyLog') = 'object' then
    for k in select jsonb_object_keys(d->'studyLog') loop
      if k > tdy::text then d := d #- array['studyLog', k]; tampered := true; end if;
    end loop;
  end if;
  if coalesce(d->'today'->>'date', '') > tdy::text then
    d := jsonb_set(d, '{today}', case when coalesce(o->'today'->>'date', '') <= tdy::text and o ? 'today' then o->'today' else '{"date": "", "xp": 0}'::jsonb end);
    tampered := true;
  end if;
  if coalesce(d->'daily'->>'date', '') > tdy::text then
    d := case when coalesce(o->'daily'->>'date', '') <= tdy::text and o ? 'daily' then jsonb_set(d, '{daily}', o->'daily') else jsonb_set(d, '{daily}', '{"date": "", "quests": [], "claimed": [], "lessons": 0, "correct": 0, "words": 0, "combo": 0, "code": 0, "ds": 0, "perfect": 0, "replays": [], "practice": 0}'::jsonb) end;
    tampered := true;
  end if;
  if coalesce(d->'weekly'->>'start', '') > tdy::text then
    d := case when coalesce(o->'weekly'->>'start', '') <= tdy::text and o ? 'weekly' then jsonb_set(d, '{weekly}', o->'weekly') else jsonb_set(d, '{weekly}', '{"start": "", "quests": [], "claimed": [], "lessons": 0, "correct": 0, "perfect": 0, "combo": 0}'::jsonb) end;
    tampered := true;
  end if;

  -- 2. The streak: only verified days can grow it (modern apps); never a day after today (all apps).
  nl := nullif(d->'streak'->>'last', '')::date;
  nc := coalesce(floor((d->'streak'->>'count')::numeric)::int, 0);
  nfz := coalesce(floor((d->>'freezes')::numeric)::int, 0);
  if nl is not null and nl = tdy then
    -- A save that says "learned today" made today, by the server's clock: today is verified.
    if not (tdy = any(new.verified_days)) then new.verified_days := array_append(new.verified_days, tdy); end if;
  end if;
  if nl is not null and (o is not null and jsonb_typeof(o->'streak') = 'object') then
    ol := nullif(o->'streak'->>'last', '')::date;
    oc := coalesce(floor((o->'streak'->>'count')::numeric)::int, 0);
    ofz := coalesce(floor((o->>'freezes')::numeric)::int, 0);
    if nl > tdy or (modern and (ol is null or nl > ol or nc > oc)) then
      -- What the server can stand behind: the last accepted streak, moved through each verified day since.
      s_count := oc; s_last := ol;
      -- Shields: the most the learner could have held (bought ones included) so a real covered day is never refused.
      s_fz := least(5, greatest(ofz, nfz) + 3 * coalesce((select count(*) from jsonb_array_elements_text(coalesce(d->'shieldsApplied', '[]'::jsonb)) x
                                                       where not coalesce(o->'shieldsApplied', '[]'::jsonb) ? x)::int, 0));
      for vd in select distinct x from unnest(new.verified_days) x where (s_last is null or x > s_last) and x <= tdy order by x loop
        select a.count, a.last, a.freezes into s_count, s_last, s_fz from public.barfi_streak_advance(s_count, s_last, s_fz, vd) a;
      end loop;
      -- Streak repairs made since the last save (src/lib/streakRepair.ts applyRepair).
      for r in select (x->>'key')::date as key, floor((x->>'count')::numeric)::int as cnt, (x->>'day')::date as day
                 from jsonb_array_elements(case when jsonb_typeof(d->'repairs') = 'array' then d->'repairs' else '[]'::jsonb end) x
                where coalesce(x->>'key', '') ~ '^\d{4}-\d{2}-\d{2}$' and coalesce(x->>'day', '') ~ '^\d{4}-\d{2}-\d{2}$'
                  and not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(o->'repairs') = 'array' then o->'repairs' else '[]'::jsonb end) y
                                   where y->>'key' = x->>'key')
                order by 1 loop
        if r.day > tdy then continue; end if;
        if s_last = r.key then
          s_count := r.cnt; s_last := greatest(s_last, r.day - 1);
        elsif s_last is not null then
          cs := s_last - (greatest(1, s_count) - 1);
          if cs > r.key and cs <= r.day + 1 then s_count := r.cnt + s_count; end if;
        end if;
      end loop;
      allowed := coalesce(s_count, 0);
      if nl > tdy or (modern and (nl > coalesce(s_last, nl - 1) or nc > allowed))
         or (not modern and nl > tdy) then
        -- Not what the server can verify: keep the streak the server stands behind (no error, nothing shown).
        d := jsonb_set(d, '{streak}', jsonb_build_object('count', coalesce(s_count, 0), 'last', coalesce(s_last::text, '')));
        d := jsonb_set(d, '{freezes}', to_jsonb(least(nfz, coalesce(s_fz, nfz))));
        d := jsonb_set(d, '{bestStreak}', to_jsonb(greatest(coalesce(floor((o->>'bestStreak')::numeric)::int, 0), coalesce(s_count, 0),
                                                            least(coalesce(floor((d->>'bestStreak')::numeric)::int, 0), coalesce(floor((o->>'bestStreak')::numeric)::int, 0)))));
        tampered := true;
      end if;
    end if;
  elsif nl is not null and nl > tdy then
    -- First save of this learner with a streak in the future: drop the future part.
    d := jsonb_set(d, '{streak}', '{"count": 0, "last": ""}'::jsonb);
    tampered := true;
  end if;

  -- 3. Energy: never more than could have come back since the last save (plus a small margin for combo and finish
  --    bonuses), unless a refill was used or bought. Never dated in the future.
  if jsonb_typeof(d->'energy') = 'object' then
    ne := coalesce(floor((d->'energy'->>'value')::numeric)::int, 30);
    na := coalesce(floor((d->'energy'->>'at')::numeric)::bigint, now_ms);
    if na > now_ms then na := now_ms; d := jsonb_set(d, '{energy,at}', to_jsonb(na)); end if;
    if o is not null and jsonb_typeof(o->'energy') = 'object' and coalesce(floor((o->'energy'->>'at')::numeric)::bigint, 0) > 0 then
      oe := coalesce(floor((o->'energy'->>'value')::numeric)::int, 30);
      oa := floor((o->'energy'->>'at')::numeric)::bigint;
      if coalesce(floor((d->'energyRefills'->>'used')::numeric)::int, 0) > coalesce(floor((o->'energyRefills'->>'used')::numeric)::int, 0)
         or (select count(*) from jsonb_array_elements(case when jsonb_typeof(d->'purchases') = 'array' then d->'purchases' else '[]'::jsonb end) p where p->>'item' = 'energy-refill')
          > (select count(*) from jsonb_array_elements(case when jsonb_typeof(o->'purchases') = 'array' then o->'purchases' else '[]'::jsonb end) p where p->>'item' = 'energy-refill') then
        bound := 35;
      else
        bound := least(35, public.barfi_energy_at(oe, oa, now_ms) + 5);
      end if;
      if ne > bound then
        d := jsonb_set(d, '{energy}', jsonb_build_object('value', bound, 'at', now_ms));
        tampered := true;
      end if;
    end if;
  end if;

  -- 4. A save that tried to use a future date doesn't keep gems or quest claims earned in it.
  if tampered and o is not null and jsonb_typeof(d->'gems') = 'object' and jsonb_typeof(o->'gems') = 'object' then
    d := jsonb_set(d, '{gems,earned}', to_jsonb(least(coalesce(floor((d->'gems'->>'earned')::numeric)::bigint, 0), coalesce(floor((o->'gems'->>'earned')::numeric)::bigint, 0))));
    if jsonb_typeof(o->'questsClaimed') = 'number' then
      d := jsonb_set(d, '{questsClaimed}', to_jsonb(least(coalesce(floor((d->>'questsClaimed')::numeric)::bigint, 0), floor((o->>'questsClaimed')::numeric)::bigint)));
    end if;
  end if;

  -- Keep the verified list short (about 400 days).
  new.verified_days := array(select distinct x from unnest(new.verified_days) x where x > tdy - 400 order by x);
  new.data := d;
  return new;
end $$;

drop trigger if exists progress_time_guard on public.progress;
create trigger progress_time_guard before insert or update on public.progress
  for each row execute function public.progress_time_guard();

-- ---------- the app's clock and offline runs ----------
-- p_session / p_mono: the app's monotonic counter right now (lib/clock monoNow). p_runs: runs finished while offline,
-- [{id, mono: {s, m, a}}]. A run is placed in time only by the counter: in this same session (now − elapsed), or after
-- an anchor this server issued earlier in its session (anchor time + elapsed). Nothing the phone says about the date
-- or time is used. Runs that can't be placed are not verified (their lessons and XP stay; they just don't grow the
-- streak). Each run is checked once (by id); repeating a call changes nothing more.
create or replace function public.progress_clock(p_session text, p_mono double precision, p_tz text default null, p_runs jsonb default '[]'::jsonb)
returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me      uuid := auth.uid();
  t       timestamptz := now();
  now_ms  bigint := floor(extract(epoch from now()) * 1000)::bigint;
  row_    public.progress%rowtype;
  ctz     text := public.barfi_valid_tz(p_tz);
  tdy     date;
  anchors jsonb;
  checked text[];
  days    date[];
  verdicts jsonb := '[]'::jsonb;
  run     jsonb;
  rid     text;
  rs      text;
  rm      double precision;
  ra      text;
  an      jsonb;
  t_run   bigint;
  dday    date;
  aid     text := gen_random_uuid()::text;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_session is null or length(p_session) > 80 or p_mono is null or p_mono < 0 then raise exception 'invalid clock' using errcode = '22023'; end if;
  perform set_config('barfi.server_clock', 'on', true);
  select * into row_ from public.progress where user_id = me for update;
  if not found then
    -- No saved progress yet: just the time (the first save creates the row; the next call anchors).
    return jsonb_build_object('now', now_ms, 'anchor', null, 'today', (t at time zone coalesce(ctz, 'Asia/Kabul'))::date, 'runs', '[]'::jsonb);
  end if;
  if ctz is not null and ctz is distinct from row_.tz then
    row_.tz_prev := row_.tz; row_.tz := ctz; row_.tz_changed_at := t;
  end if;
  tdy := public.barfi_today(row_.tz, row_.tz_prev, row_.tz_changed_at, t);
  anchors := coalesce(row_.clock_anchors, '[]'::jsonb);
  checked := coalesce(row_.checked_runs, '{}');
  days := coalesce(row_.verified_days, '{}');

  for run in select x from jsonb_array_elements(case when jsonb_typeof(p_runs) = 'array' then p_runs else '[]'::jsonb end) x limit 200 loop
    rid := left(run->>'id', 80);
    if rid is null or rid = '' then continue; end if;
    if rid = any(checked) then
      verdicts := verdicts || jsonb_build_object('id', rid, 'ok', false, 'seen', true);
      continue;
    end if;
    rs := run->'mono'->>'s';
    rm := case when jsonb_typeof(run->'mono'->'m') = 'number' then (run->'mono'->>'m')::double precision end;
    ra := run->'mono'->>'a';
    t_run := null;
    if rs is not null and rm is not null then
      if rs = p_session and rm <= p_mono then
        t_run := now_ms - floor(p_mono - rm)::bigint;
      elsif ra is not null then
        select a into an from jsonb_array_elements(anchors) a where a->>'id' = ra and a->>'s' = rs limit 1;
        if an is not null and rm >= (an->>'m')::double precision then
          t_run := (an->>'t')::bigint + floor(rm - (an->>'m')::double precision)::bigint;
        end if;
      end if;
    end if;
    if t_run is not null and t_run <= now_ms then
      dday := (to_timestamp(t_run / 1000.0) at time zone row_.tz)::date;
      if row_.tz_prev is not null and row_.tz_changed_at > t - interval '24 hours' then
        dday := least(dday, (to_timestamp(t_run / 1000.0) at time zone row_.tz_prev)::date);
      end if;
      if dday <= tdy and not (dday = any(days)) then days := array_append(days, dday); end if;
      verdicts := verdicts || jsonb_build_object('id', rid, 'ok', true, 'day', dday);
    else
      verdicts := verdicts || jsonb_build_object('id', rid, 'ok', false);
    end if;
    checked := array_append(checked, rid);
  end loop;

  anchors := (select coalesce(jsonb_agg(a order by n), '[]'::jsonb)
                from (select a, n from jsonb_array_elements(anchors || jsonb_build_array(jsonb_build_object('id', aid, 's', p_session, 'm', p_mono, 't', now_ms)))
                        with ordinality as e(a, n) order by n desc limit 20) z);
  update public.progress
     set tz = row_.tz, tz_prev = row_.tz_prev, tz_changed_at = row_.tz_changed_at,
         clock_anchors = anchors,
         checked_runs = (select coalesce(array_agg(c order by n), '{}') from (select c, n from unnest(checked) with ordinality as u(c, n) order by n desc limit 300) z),
         verified_days = array(select distinct x from unnest(days) x where x > tdy - 400 order by x)
   where user_id = me;
  return jsonb_build_object('now', now_ms, 'anchor', aid, 'today', tdy, 'tz', row_.tz, 'runs', verdicts);
end $$;

revoke all on function public.progress_clock(text, double precision, text, jsonb) from public, anon;
grant execute on function public.progress_clock(text, double precision, text, jsonb) to authenticated;
revoke all on function public.server_now() from public;
grant execute on function public.server_now() to anon, authenticated;
revoke all on function public.progress_time_guard() from public, anon, authenticated;
revoke all on function public.barfi_streak_advance(int, date, int, date) from public, anon;
revoke all on function public.barfi_energy_at(int, bigint, bigint) from public, anon;
revoke all on function public.barfi_today(text, text, timestamptz, timestamptz) from public, anon;
revoke all on function public.barfi_valid_tz(text) from public, anon;
