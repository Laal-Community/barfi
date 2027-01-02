-- Barfi Plus (برفی پلاس), discount codes, streak shields that come with a plan, and the plan badges.
-- Run once in the Supabase SQL editor after 0024 (0022 is kept for the open launch-checklist PR; numbers only order
-- the files). Additive and idempotent: safe to run again. Needs 0003 or 0008 (entitlements), 0005 (is_admin),
-- 0016 + 0021 (the progress time guard and energy), 0020 (Super), 0023 (super_badges) and 0024 (the free month).
--
--   * Barfi Plus: 49 AFN for 30 days. Everything Super has except that it does NOT remove ads, with its own limits:
--       twice the energy (60 full instead of 30, refilled in the same 18 hours), 2 calls a day of 5 minutes each,
--       15 text messages a day (Asia/Kabul days). Mirrored in api/_lib/tutor/plans.ts (PLAN_LIMITS) and
--       src/lib/energy.ts (the energy boost); tests check they match.
--       - public.super_members.plan        'super' (default, every existing row) or 'plus': an admin grant of either plan.
--       - public.entitlements.barfi_plus_until   Barfi Plus bought in the app (HesabPay, product 'bplus30').
--       - public.barfi_super_until(u)      now counts only Super grants (plan = 'super'); Plus is never Super.
--       - public.barfi_plus_until(u)       the end of the learner's Plus (ms), like barfi_super_until.
--       - public.barfi_plan(u)             'super' | 'plus' | 'free' right now (Super wins when both are running).
--       - public.my_super()                also says plan, plus_until and plus_active ('until' stays Super's end, so
--                                          older apps keep reading Super only).
--       - public.tutor_quota(k, take)      the Plus limits (plan 'plus' in the answer).
--       - public.progress_time_guard()     the save check allows Plus's bigger energy bar (bound 65 instead of 35).
--       - public.plan_badges(ids)          which of the given learners are Super or Plus now (blue / gray badge).
--   * Streak shields with a plan: each Super period gives 2 shields, each Plus period 1, once per period
--       (public.plan_freeze_grants keyed on the learner, the plan and that period's end). public.claim_plan_freezes()
--       records the grant for the period running now and lists every grant, so the app adds each one exactly once.
--   * Discount codes for buying Super or Plus:
--       - public.discount_codes            code, percent or fixed AFN amount, which plans, optional max uses and
--                                          expiry, active switch. Codes are never deleted (their stats stay); an admin
--                                          turns one off instead.
--       - public.discount_redemptions      one row per learner per code: the plan, list price, discount and final
--                                          price; 'applied' when the learner applies it on the Buy page, 'paid' when the
--                                          admin activates that plan for them as paid (or HesabPay confirms the payment).
--       - public.discount_check / discount_apply      for the learner (checked on the server; the price never goes below 0).
--       - public.admin_discount_list / admin_discount_save / admin_discount_set_active   Admin › Discount codes, with
--                                          per-code stats: times used, unique learners, total discount, revenue after
--                                          discount, last used.
--   * admin_super_add / admin_super_list   take and show the plan; a paid activation marks the learner's applied code paid.
--   * HesabPay (still turned off in the app): product 'bplus30' and an optional discount code on a purchase.
--
-- Tested by supabase/plus_and_codes.sql.test.ts. Rollback: supabase/rollback/0025_barfi_plus_and_discount_codes_rollback.sql.

-- ---------- plans on admin grants and app purchases ----------
alter table public.super_members add column if not exists plan text not null default 'super';
do $$ begin
  alter table public.super_members add constraint super_members_plan_check check (plan in ('super', 'plus'));
exception when duplicate_object then null; end $$;
alter table public.entitlements add column if not exists barfi_plus_until timestamptz;

-- The prices the server stands behind (AFN for 30 days). Mirrors src/lib/superPrice.ts and api/_lib/pay.ts PRODUCTS.
create or replace function public.barfi_plan_price(p_plan text)
returns numeric
language sql immutable set search_path = '' as $$
  select case p_plan when 'super' then 99::numeric when 'plus' then 49::numeric end;
$$;

-- ---------- the one Super status, now Super grants only ----------
create or replace function public.barfi_super_until(p_user uuid)
returns bigint
language sql stable security definer set search_path = '' as $$
  with g as (
    select case when m.until is null then 253402300799000::bigint else floor(extract(epoch from m.until) * 1000)::bigint end as ms
      from public.super_members m join auth.users u on lower(u.email) = m.email
     where u.id = p_user and m.plan = 'super'
    union all
    select floor(extract(epoch from e.plus_until) * 1000)::bigint
      from public.entitlements e where e.user_id = p_user and e.plus_until is not null
    union all
    select floor(extract(epoch from r.super_until) * 1000)::bigint
      from public.pro_invite_rewards r where r.user_id = p_user
  )
  select max(ms) from g;
$$;

-- ---------- Barfi Plus ----------
create or replace function public.barfi_plus_until(p_user uuid)
returns bigint
language sql stable security definer set search_path = '' as $$
  with g as (
    select case when m.until is null then 253402300799000::bigint else floor(extract(epoch from m.until) * 1000)::bigint end as ms
      from public.super_members m join auth.users u on lower(u.email) = m.email
     where u.id = p_user and m.plan = 'plus'
    union all
    select floor(extract(epoch from e.barfi_plus_until) * 1000)::bigint
      from public.entitlements e where e.user_id = p_user and e.barfi_plus_until is not null
  )
  select max(ms) from g;
$$;

create or replace function public.barfi_plan(p_user uuid)
returns text
language sql stable security definer set search_path = '' as $$
  select case
    when coalesce(public.barfi_super_until(p_user) > floor(extract(epoch from now()) * 1000), false) then 'super'
    when coalesce(public.barfi_plus_until(p_user) > floor(extract(epoch from now()) * 1000), false) then 'plus'
    else 'free' end;
$$;

create or replace function public.my_super()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  ms bigint;
  pu bigint;
  t bigint := floor(extract(epoch from now()) * 1000);
begin
  if me is null then return jsonb_build_object('until', null, 'active', false, 'plan', 'free', 'plus_until', null, 'plus_active', false); end if;
  ms := public.barfi_super_until(me);
  pu := public.barfi_plus_until(me);
  return jsonb_build_object('until', ms, 'active', coalesce(ms > t, false), 'plus_until', pu, 'plus_active', coalesce(pu > t, false),
    'plan', case when coalesce(ms > t, false) then 'super' when coalesce(pu > t, false) then 'plus' else 'free' end);
end $$;

-- ---------- tutor limits with Plus ----------
--   free  : 1 call a day (2 minutes), 5 text messages a day          (Asia/Kabul days)
--   plus  : 2 calls a day (5 minutes each), 15 text messages a day   (Asia/Kabul days)
--   super : 2 calls a day (5 minutes each), 30 text messages per rolling 12 hours
create or replace function public.tutor_quota(p_kind text, p_take boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  t0 timestamptz := now();
  t0ms bigint := floor(extract(epoch from now()) * 1000);
  su bigint;
  pu bigint;
  plan text;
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
  pu := public.barfi_plus_until(me);
  plan := case when coalesce(su > t0ms, false) then 'super' when coalesce(pu > t0ms, false) then 'plus' else 'free' end;

  if p_kind = 'call' then
    lim := case when plan = 'free' then 1 else 2 end;      -- calls per Kabul day
    since := day0; reset := day0 + interval '1 day';
  elsif plan = 'super' then
    lim := 30;                                               -- Super: 30 messages per rolling 12 hours
    since := t0 - interval '12 hours'; reset := null;
  else
    lim := case when plan = 'plus' then 15 else 5 end;       -- Plus 15, free 5 messages per Kabul day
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
    'ok', ok, 'plan', plan, 'kind', p_kind,
    'used', used, 'limit', lim, 'remaining', greatest(0, lim - used),
    'reset_at', floor(extract(epoch from reset) * 1000),
    'call_seconds', case when plan = 'free' then 120 else 300 end,
    'super_until', su, 'plus_until', pu);
end $$;

-- ---------- energy with Plus: twice the bar, the same 18 hours to fill it ----------
-- p_boost 2: full is 60, one point comes back every 18 minutes (1080000 ms), combo bonuses up to 65.
create or replace function public.barfi_energy_at_boost(p_value int, p_at bigint, p_now bigint, p_boost int)
returns int
language sql immutable set search_path = '' as $$
  select case when p_value >= 30 * greatest(1, p_boost) then least(p_value, 35 + 30 * (greatest(1, p_boost) - 1))
              else least(30 * greatest(1, p_boost), greatest(0, p_value)
                         + greatest(0, floor((p_now - least(p_at, p_now)) / (2160000.0 / greatest(1, p_boost))))::int) end;
$$;

-- The save check from 0016, with only the energy bound changed for Plus (everything else is the same text).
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
  -- Barfi Plus (0025): twice the energy (60 full, 65 with combo bonuses), refilled in the same 18 hours.
  boost int := 1;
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
    boost := case when public.barfi_plan(new.user_id) = 'plus' then 2 else 1 end;
    ne := coalesce(floor((d->'energy'->>'value')::numeric)::int, 30);
    na := coalesce(floor((d->'energy'->>'at')::numeric)::bigint, now_ms);
    if na > now_ms then na := now_ms; d := jsonb_set(d, '{energy,at}', to_jsonb(na)); end if;
    if o is not null and jsonb_typeof(o->'energy') = 'object' and coalesce(floor((o->'energy'->>'at')::numeric)::bigint, 0) > 0 then
      oe := coalesce(floor((o->'energy'->>'value')::numeric)::int, 30);
      oa := floor((o->'energy'->>'at')::numeric)::bigint;
      if coalesce(floor((d->'energyRefills'->>'used')::numeric)::int, 0) > coalesce(floor((o->'energyRefills'->>'used')::numeric)::int, 0)
         or (select count(*) from jsonb_array_elements(case when jsonb_typeof(d->'purchases') = 'array' then d->'purchases' else '[]'::jsonb end) p where p->>'item' = 'energy-refill')
          > (select count(*) from jsonb_array_elements(case when jsonb_typeof(o->'purchases') = 'array' then o->'purchases' else '[]'::jsonb end) p where p->>'item' = 'energy-refill') then
        bound := 35 + 30 * (boost - 1);
      else
        bound := case when boost > 1 then least(65, public.barfi_energy_at_boost(oe, oa, now_ms, boost) + 5)
                      else least(35, public.barfi_energy_at(oe, oa, now_ms) + 5) end;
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


-- ---------- plan badges: blue for Super, gray for Plus, none for the free plan ----------
-- Answers only which of the asked learners have a plan right now and which one, never an end date or how it was given.
create or replace function public.plan_badges(p_ids uuid[])
returns table (id uuid, plan text)
language sql stable security definer set search_path = '' as $$
  select x.id, x.plan from (
    select u.id, public.barfi_plan(u.id) as plan
      from (select distinct v as id from unnest((coalesce(p_ids, '{}'::uuid[]))[1:300]) as v where v is not null) u
  ) x where x.plan <> 'free';
$$;

-- ---------- streak shields that come with a plan ----------
create table if not exists public.plan_freeze_grants (
  user_id      uuid not null references auth.users (id) on delete cascade,
  plan         text not null check (plan in ('super', 'plus')),
  period_until bigint not null,                                  -- the end (ms) of the period the shields came with
  freezes      int not null check (freezes between 1 and 5),
  granted_at   timestamptz not null default now(),
  primary key (user_id, plan, period_until)
);
alter table public.plan_freeze_grants enable row level security;
revoke all on table public.plan_freeze_grants from anon, authenticated, public;

-- Records the shields for the plan period running now (Super 2, Plus 1; once per period: a renewal or a new grant
-- has a new end and gives them again) and returns every grant of the last 400 days as
-- [{"id": "plan-super-<end>", "plan", "freezes", "at" (ms)}]. The app adds each id to its shields once.
create or replace function public.claim_plan_freezes()
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  t bigint := floor(extract(epoch from now()) * 1000);
  su bigint;
  pu bigint;
begin
  if me is null then raise exception 'claim_plan_freezes: sign in first' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('plan-freezes:' || me::text, 0));
  su := public.barfi_super_until(me);
  pu := public.barfi_plus_until(me);
  if coalesce(su > t, false) then
    insert into public.plan_freeze_grants (user_id, plan, period_until, freezes) values (me, 'super', su, 2) on conflict do nothing;
  elsif coalesce(pu > t, false) then
    insert into public.plan_freeze_grants (user_id, plan, period_until, freezes) values (me, 'plus', pu, 1) on conflict do nothing;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', 'plan-' || g.plan || '-' || g.period_until, 'plan', g.plan, 'freezes', g.freezes,
                                                       'at', floor(extract(epoch from g.granted_at) * 1000)::bigint) order by g.granted_at)
                     from public.plan_freeze_grants g where g.user_id = me and g.granted_at > now() - interval '400 days'), '[]'::jsonb);
end $$;

-- ---------- discount codes ----------
create table if not exists public.discount_codes (
  code        text primary key check (code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'),
  kind        text not null check (kind in ('percent', 'amount')),
  value       numeric(10, 2) not null check (value > 0 and (kind <> 'percent' or value <= 100)),
  plans       text[] not null default array['super', 'plus'] check (cardinality(plans) between 1 and 2 and plans <@ array['super', 'plus']),
  max_uses    int check (max_uses is null or max_uses > 0),
  expires_at  timestamptz,
  active      boolean not null default true,
  note        text check (note is null or char_length(note) <= 300),
  created_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.discount_codes enable row level security;
revoke all on table public.discount_codes from anon, authenticated, public;

create table if not exists public.discount_redemptions (
  id           bigint generated always as identity primary key,
  code         text not null references public.discount_codes (code) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  plan         text not null check (plan in ('super', 'plus')),
  list_afn     numeric(10, 2) not null check (list_afn >= 0),
  discount_afn numeric(10, 2) not null check (discount_afn >= 0),
  final_afn    numeric(10, 2) not null check (final_afn >= 0),
  status       text not null default 'applied' check (status in ('applied', 'paid', 'cancelled')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  paid_at      timestamptz,
  unique (code, user_id)
);
create index if not exists discount_redemptions_user_idx on public.discount_redemptions (user_id, updated_at desc);
alter table public.discount_redemptions enable row level security;
revoke all on table public.discount_redemptions from anon, authenticated, public;

create or replace function public.discount_norm(p_code text)
returns text
language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
$$;

-- The price of p_plan for p_user with p_code: {"ok", "reason"?, "code", "plan", "kind", "value", "list", "discount",
-- "final"}. reason: bad_plan | not_found | inactive | expired | wrong_plan | used_up | already_used.
-- An unpaid 'applied' use holds a place for 7 days when counting max uses. The final price is never below 0.
create or replace function public.discount_quote(p_user uuid, p_code text, p_plan text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.discount_codes;
  cd text := public.discount_norm(p_code);
  list numeric := public.barfi_plan_price(p_plan);
  off numeric;
  taken int;
begin
  if list is null then return jsonb_build_object('ok', false, 'reason', 'bad_plan'); end if;
  select * into c from public.discount_codes x where x.code = cd;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found', 'plan', p_plan, 'list', list); end if;
  if not c.active then return jsonb_build_object('ok', false, 'reason', 'inactive', 'code', c.code, 'plan', p_plan, 'list', list); end if;
  if c.expires_at is not null and c.expires_at <= now() then return jsonb_build_object('ok', false, 'reason', 'expired', 'code', c.code, 'plan', p_plan, 'list', list); end if;
  if not (p_plan = any (c.plans)) then return jsonb_build_object('ok', false, 'reason', 'wrong_plan', 'code', c.code, 'plan', p_plan, 'list', list, 'plans', to_jsonb(c.plans)); end if;
  if exists (select 1 from public.discount_redemptions r where r.code = c.code and r.user_id = p_user and r.status = 'paid') then
    return jsonb_build_object('ok', false, 'reason', 'already_used', 'code', c.code, 'plan', p_plan, 'list', list);
  end if;
  if c.max_uses is not null then
    select count(*) into taken from public.discount_redemptions r
     where r.code = c.code and r.user_id is distinct from p_user
       and (r.status = 'paid' or (r.status = 'applied' and r.updated_at > now() - interval '7 days'));
    if taken >= c.max_uses then return jsonb_build_object('ok', false, 'reason', 'used_up', 'code', c.code, 'plan', p_plan, 'list', list); end if;
  end if;
  off := case when c.kind = 'percent' then round(list * c.value / 100) else c.value end;
  off := least(list, greatest(0, off));
  return jsonb_build_object('ok', true, 'code', c.code, 'plan', p_plan, 'kind', c.kind, 'value', c.value,
                            'list', list, 'discount', off, 'final', greatest(0, list - off));
end $$;

-- The learner checks a code for a plan (nothing is written).
create or replace function public.discount_check(p_code text, p_plan text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'discount: sign in first' using errcode = '42501'; end if;
  return public.discount_quote(auth.uid(), p_code, p_plan);
end $$;

-- Apply a code for the learner and a plan: one row per learner per code ('applied' until the plan is activated as
-- paid). Applying another code for the same plan cancels the earlier unpaid one, so one purchase uses one code.
-- Returns the quote, plus "redemption" (its id) when it was applied.
create or replace function public.discount_apply_for(p_user uuid, p_code text, p_plan text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  q jsonb;
  rid bigint;
begin
  if p_user is null then raise exception 'discount: sign in first' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('discount:' || public.discount_norm(p_code), 0));
  q := public.discount_quote(p_user, p_code, p_plan);
  if not (q->>'ok')::boolean then return q; end if;
  update public.discount_redemptions set status = 'cancelled', updated_at = now()
   where user_id = p_user and plan = p_plan and status = 'applied' and code <> q->>'code';
  insert into public.discount_redemptions as r (code, user_id, plan, list_afn, discount_afn, final_afn)
    values (q->>'code', p_user, p_plan, (q->>'list')::numeric, (q->>'discount')::numeric, (q->>'final')::numeric)
  on conflict (code, user_id) do update set plan = excluded.plan, list_afn = excluded.list_afn, discount_afn = excluded.discount_afn,
    final_afn = excluded.final_afn, status = 'applied', updated_at = now()
    where r.status <> 'paid'
  returning r.id into rid;
  return q || jsonb_build_object('redemption', rid);
end $$;

create or replace function public.discount_apply(p_code text, p_plan text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  return public.discount_apply_for(auth.uid(), p_code, p_plan);
end $$;

-- Mark the learner's applied code for a plan as paid (the plan was activated as paid). Returns {code, final} or null.
create or replace function public.discount_mark_paid(p_user uuid, p_plan text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  r public.discount_redemptions;
begin
  select * into r from public.discount_redemptions x
   where x.user_id = p_user and x.plan = p_plan and x.status = 'applied' and x.updated_at > now() - interval '30 days'
   order by x.updated_at desc limit 1 for update;
  if not found then return null; end if;
  update public.discount_redemptions set status = 'paid', paid_at = now(), updated_at = now() where id = r.id;
  return jsonb_build_object('code', r.code, 'final', r.final_afn, 'discount', r.discount_afn, 'list', r.list_afn);
end $$;

-- ---------- admin: discount codes ----------
-- Every code with its stats: uses (paid), learners (distinct paid), applied (waiting for payment), total discount,
-- revenue after discount, last used. (Dropped first so this file runs again after 0026 changed its columns.)
drop function if exists public.admin_discount_list();
create or replace function public.admin_discount_list()
returns table (code text, kind text, value numeric, plans text[], max_uses int, expires_at timestamptz, active boolean,
               note text, created_by text, created_at timestamptz, updated_at timestamptz,
               uses bigint, users bigint, applied bigint, discount_total numeric, revenue numeric, last_used timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return query
    select c.code, c.kind, c.value, c.plans, c.max_uses, c.expires_at, c.active, c.note, c.created_by, c.created_at, c.updated_at,
           count(r.id) filter (where r.status = 'paid'),
           count(distinct r.user_id) filter (where r.status = 'paid'),
           count(r.id) filter (where r.status = 'applied'),
           coalesce(sum(r.discount_afn) filter (where r.status = 'paid'), 0),
           coalesce(sum(r.final_afn) filter (where r.status = 'paid'), 0),
           max(r.paid_at) filter (where r.status = 'paid')
      from public.discount_codes c left join public.discount_redemptions r on r.code = c.code
     group by c.code
     order by c.created_at desc;
end $$;

-- Create or edit a code. p_kind 'percent' (1-100) | 'amount' (AFN); p_plans a subset of {super, plus}.
create or replace function public.admin_discount_save(p_code text, p_kind text, p_value numeric, p_plans text[],
                                                      p_max_uses int default null, p_expires_at timestamptz default null,
                                                      p_active boolean default true, p_note text default null)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  cd text := public.discount_norm(p_code);
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  pl text[] := array(select distinct x from unnest(coalesce(p_plans, '{}'::text[])) x where x in ('super', 'plus') order by 1);
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  if cd !~ '^[A-Z0-9][A-Z0-9_-]{2,31}$' then raise exception 'bad code' using errcode = '22023'; end if;
  if p_kind is null or p_kind not in ('percent', 'amount') then raise exception 'bad kind' using errcode = '22023'; end if;
  if p_value is null or p_value <= 0 or (p_kind = 'percent' and p_value > 100) then raise exception 'bad value' using errcode = '22023'; end if;
  if cardinality(pl) = 0 then raise exception 'choose a plan' using errcode = '22023'; end if;
  if p_max_uses is not null and p_max_uses < 1 then raise exception 'bad max uses' using errcode = '22023'; end if;
  insert into public.discount_codes as c (code, kind, value, plans, max_uses, expires_at, active, note, created_by)
    values (cd, p_kind, p_value, pl, p_max_uses, p_expires_at, coalesce(p_active, true), nullif(left(btrim(coalesce(p_note, '')), 300), ''), me)
  on conflict (code) do update set kind = excluded.kind, value = excluded.value, plans = excluded.plans, max_uses = excluded.max_uses,
    expires_at = excluded.expires_at, active = excluded.active, note = excluded.note, updated_at = now();
end $$;

create or replace function public.admin_discount_set_active(p_code text, p_active boolean)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  update public.discount_codes set active = coalesce(p_active, false), updated_at = now() where code = public.discount_norm(p_code);
end $$;

-- ---------- admin: Super and Plus users ----------
drop function if exists public.admin_super_list();
create or replace function public.admin_super_list()
returns table (email text, source text, kind text, amount_afn numeric, note text, until timestamptz, added_by text,
               created_at timestamptz, updated_at timestamptz, has_account boolean, plan text)
language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return query
    select m.email, 'admin'::text, m.kind, m.amount_afn, m.note, m.until, m.added_by, m.created_at, m.updated_at,
           exists (select 1 from auth.users u where lower(u.email) = m.email), m.plan
      from public.super_members m
    union all
    select lower(u.email)::text, 'app'::text, 'paid'::text, null::numeric, null::text, e.plus_until, null::text,
           e.updated_at, e.updated_at, true, 'super'::text
      from public.entitlements e join auth.users u on u.id = e.user_id
     where e.plus_until is not null
    union all
    select lower(u.email)::text, 'app'::text, 'paid'::text, null::numeric, null::text, e.barfi_plus_until, null::text,
           e.updated_at, e.updated_at, true, 'plus'::text
      from public.entitlements e join auth.users u on u.id = e.user_id
     where e.barfi_plus_until is not null
    order by 8 desc;
end $$;

-- Add or update an admin grant of Super or Plus. A paid grant marks the learner's applied discount code for that plan
-- as paid, and when no amount is given the amount is the code's final price. Returns {code, final} for that code or null.
drop function if exists public.admin_super_add(text, text, timestamptz, numeric, text);
create or replace function public.admin_super_add(p_email text, p_kind text, p_until timestamptz default null,
                                                  p_amount numeric default null, p_note text default null, p_plan text default 'super')
returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  target text := lower(trim(coalesce(p_email, '')));
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  pl text := coalesce(p_plan, 'super');
  uid uuid;
  used jsonb;
  amt numeric := p_amount;
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  if target !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid email' using errcode = '22023'; end if;
  if p_kind is null or p_kind not in ('gift', 'paid') then raise exception 'choose gift or paid' using errcode = '22023'; end if;
  if pl not in ('super', 'plus') then raise exception 'choose super or plus' using errcode = '22023'; end if;
  if p_amount is not null and p_amount < 0 then raise exception 'bad amount' using errcode = '22023'; end if;
  if p_kind = 'paid' then
    select u.id into uid from auth.users u where lower(u.email) = target limit 1;
    if uid is not null then used := public.discount_mark_paid(uid, pl); end if;
    if amt is null and used is not null then amt := (used->>'final')::numeric; end if;
  end if;
  insert into public.super_members as s (email, kind, amount_afn, note, until, added_by, plan)
    values (target, p_kind, case when p_kind = 'paid' then amt end, nullif(left(trim(coalesce(p_note, '')), 300), ''), p_until, me, pl)
  on conflict (email) do update set kind = excluded.kind, amount_afn = excluded.amount_afn, note = excluded.note,
    until = excluded.until, added_by = excluded.added_by, plan = excluded.plan, updated_at = now();
  return used;
end $$;

-- ---------- HesabPay: Plus and discount codes (checkout is still turned off in the app) ----------
do $$ begin
  if to_regclass('public.purchases') is not null then
    alter table public.purchases add column if not exists discount_redemption bigint;
    alter table public.purchases drop constraint if exists purchases_product_check;
    alter table public.purchases add constraint purchases_product_check check (product in ('gems100', 'plus30', 'bplus30'));
    alter table public.purchases drop constraint if exists purchases_amount_afn_check;
    alter table public.purchases add constraint purchases_amount_afn_check check (amount_afn >= 0);
  end if;
end $$;

-- Only where the HesabPay purchases table exists (0003). Some databases never ran 0003.
do $outer$ begin
  if to_regclass('public.purchases') is not null then
    execute $sql$
create or replace function public.fulfill_purchase(p_purchase uuid, p_transaction text, p_amount numeric)
returns text
language plpgsql security definer set search_path = '' as $fn$
declare
  p public.purchases%rowtype;
begin
  if p_transaction is null or p_transaction = '' then
    raise exception 'transaction id required';
  end if;
  if exists (select 1 from public.purchases where transaction_id = p_transaction) then
    return 'duplicate';
  end if;
  select * into p from public.purchases where id = p_purchase for update;
  if not found then return 'not_found'; end if;
  if p.status = 'paid' then return 'duplicate'; end if;
  if p_amount is null or p_amount < p.amount_afn then
    update public.purchases set status = 'review', transaction_id = p_transaction, paid_amount = p_amount where id = p.id;
    return 'mismatch';
  end if;

  update public.purchases
     set status = 'paid', transaction_id = p_transaction, paid_amount = p_amount, paid_at = now()
   where id = p.id;

  insert into public.entitlements (user_id) values (p.user_id) on conflict (user_id) do nothing;
  if p.product = 'gems100' then
    update public.entitlements set paid_gems = paid_gems + 100, updated_at = now() where user_id = p.user_id;
  elsif p.product = 'plus30' then
    update public.entitlements
       set plus_until = greatest(coalesce(plus_until, now()), now()) + interval '30 days', updated_at = now()
     where user_id = p.user_id;
  elsif p.product = 'bplus30' then
    update public.entitlements
       set barfi_plus_until = greatest(coalesce(barfi_plus_until, now()), now()) + interval '30 days', updated_at = now()
     where user_id = p.user_id;
  end if;
  if p.discount_redemption is not null then
    update public.discount_redemptions set status = 'paid', paid_at = now(), updated_at = now()
     where id = p.discount_redemption and user_id = p.user_id and status <> 'paid';
  end if;
  return 'fulfilled';
end $fn$
    $sql$;
    revoke all on function public.fulfill_purchase(uuid, text, numeric) from public, anon, authenticated;
    grant execute on function public.fulfill_purchase(uuid, text, numeric) to service_role;
  end if;
end $outer$;

-- ---------- grants ----------
revoke all on function public.barfi_plan_price(text) from public, anon;
grant execute on function public.barfi_plan_price(text) to authenticated, service_role;
revoke all on function public.barfi_super_until(uuid) from public, anon, authenticated;
grant execute on function public.barfi_super_until(uuid) to service_role;
revoke all on function public.barfi_plus_until(uuid) from public, anon, authenticated;
grant execute on function public.barfi_plus_until(uuid) to service_role;
revoke all on function public.barfi_plan(uuid) from public, anon, authenticated;
grant execute on function public.barfi_plan(uuid) to service_role;
revoke all on function public.my_super() from public, anon;
grant execute on function public.my_super() to authenticated;
revoke all on function public.tutor_quota(text, boolean) from public, anon;
grant execute on function public.tutor_quota(text, boolean) to authenticated;
revoke all on function public.barfi_energy_at_boost(int, bigint, bigint, int) from public, anon;
revoke all on function public.progress_time_guard() from public, anon, authenticated;
revoke all on function public.plan_badges(uuid[]) from public, anon;
grant execute on function public.plan_badges(uuid[]) to authenticated;
revoke all on function public.claim_plan_freezes() from public, anon;
grant execute on function public.claim_plan_freezes() to authenticated;
revoke all on function public.discount_norm(text) from public, anon;
revoke all on function public.discount_quote(uuid, text, text) from public, anon, authenticated;
revoke all on function public.discount_check(text, text) from public, anon;
grant execute on function public.discount_check(text, text) to authenticated;
revoke all on function public.discount_apply_for(uuid, text, text) from public, anon, authenticated;
grant execute on function public.discount_apply_for(uuid, text, text) to service_role;
revoke all on function public.discount_apply(text, text) from public, anon;
grant execute on function public.discount_apply(text, text) to authenticated;
revoke all on function public.discount_mark_paid(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_discount_list() from public, anon;
grant execute on function public.admin_discount_list() to authenticated;
revoke all on function public.admin_discount_save(text, text, numeric, text[], int, timestamptz, boolean, text) from public, anon;
grant execute on function public.admin_discount_save(text, text, numeric, text[], int, timestamptz, boolean, text) to authenticated;
revoke all on function public.admin_discount_set_active(text, boolean) from public, anon;
grant execute on function public.admin_discount_set_active(text, boolean) to authenticated;
revoke all on function public.admin_super_list() from public, anon;
grant execute on function public.admin_super_list() to authenticated;
revoke all on function public.admin_super_add(text, text, timestamptz, numeric, text, text) from public, anon;
grant execute on function public.admin_super_add(text, text, timestamptz, numeric, text, text) to authenticated;
