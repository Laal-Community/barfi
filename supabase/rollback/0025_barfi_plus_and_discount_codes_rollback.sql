-- Undo 0025_barfi_plus_and_discount_codes.sql. Run in the Supabase SQL editor only if needed.
-- * Puts back barfi_super_until (0024), my_super, tutor_quota, admin_super_list, admin_super_add (0020), the progress
--   time guard (0016) and fulfill_purchase (0003) exactly as they were.
-- * DELETES Barfi Plus grants (super_members rows with plan 'plus'), Plus bought in the app (entitlements.barfi_plus_until),
--   every discount code and its uses, and the record of shields given with a plan (shields already added stay with
--   the learners). Note what you need first:  select * from public.discount_codes;  select * from public.discount_redemptions;
drop function if exists public.plan_badges(uuid[]);
drop function if exists public.claim_plan_freezes();
drop function if exists public.admin_discount_list();
drop function if exists public.admin_discount_save(text, text, numeric, text[], int, timestamptz, boolean, text);
drop function if exists public.admin_discount_save(text, text, numeric, text[], int, timestamptz, boolean, text, text, int); -- 0026
drop function if exists public.discount_grant_end(timestamptz, text, int); -- 0026
drop function if exists public.admin_discount_set_active(text, boolean);
drop function if exists public.discount_apply(text, text);
drop function if exists public.discount_apply_for(uuid, text, text);
drop function if exists public.discount_check(text, text);
drop function if exists public.discount_mark_paid(uuid, text);
drop function if exists public.discount_quote(uuid, text, text);
drop function if exists public.discount_norm(text);
drop table if exists public.discount_redemptions;
drop table if exists public.discount_codes;
drop table if exists public.plan_freeze_grants;

-- the save check as in 0016_server_time.sql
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
drop function if exists public.barfi_energy_at_boost(int, bigint, bigint, int);

-- barfi_super_until as in 0024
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

-- my_super and tutor_quota as in 0020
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

drop function if exists public.barfi_plan(uuid);
drop function if exists public.barfi_plus_until(uuid);

-- admin_super_list / admin_super_add as in 0020
drop function if exists public.admin_super_list();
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
           e.updated_at, e.updated_at, true
      from public.entitlements e join auth.users u on u.id = e.user_id
     where e.plus_until is not null
    order by 8 desc;
end $$;

drop function if exists public.admin_super_add(text, text, timestamptz, numeric, text, text);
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

revoke all on function public.admin_super_list() from public, anon;
grant execute on function public.admin_super_list() to authenticated;
revoke all on function public.admin_super_add(text, text, timestamptz, numeric, text) from public, anon;
grant execute on function public.admin_super_add(text, text, timestamptz, numeric, text) to authenticated;

-- fulfill_purchase as in 0003, and purchases back to Super and gems only
create or replace function public.fulfill_purchase(p_purchase uuid, p_transaction text, p_amount numeric)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  p public.purchases%rowtype;
begin
  if p_transaction is null or p_transaction = '' then
    raise exception 'transaction id required';
  end if;
  -- The same HesabPay transaction already paid for a purchase (a retried webhook): nothing more to do.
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
    -- 30 days from now, or added to a Plus period that is still running. No automatic renewal.
    update public.entitlements
       set plus_until = greatest(coalesce(plus_until, now()), now()) + interval '30 days', updated_at = now()
     where user_id = p.user_id;
  end if;
  return 'fulfilled';
end $$;

do $$ begin
  if to_regclass('public.purchases') is not null then
    delete from public.purchases where product = 'bplus30';
    alter table public.purchases drop constraint if exists purchases_product_check;
    alter table public.purchases add constraint purchases_product_check check (product in ('gems100', 'plus30'));
    alter table public.purchases drop column if exists discount_redemption;
  end if;
end $$;

delete from public.super_members where plan = 'plus';
alter table public.super_members drop constraint if exists super_members_plan_check;
alter table public.super_members drop column if exists plan;
alter table public.entitlements drop column if exists barfi_plus_until;
drop function if exists public.barfi_plan_price(text);
