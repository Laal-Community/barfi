-- How long a discount code's plan lasts (Admin › Discount codes: days, months or no end).
-- Run once in the Supabase SQL editor after 0025. Additive and idempotent: safe to run again. Works with or without
-- the HesabPay purchases table (0003): everything that touches public.purchases is inside a to_regclass guard.
--
--   * public.discount_codes.grant_unit / grant_count   'days' (1-3650) | 'months' (1-120) | 'forever' (no count).
--       NULL (every code made before this migration) keeps today's behaviour exactly: the plan lasts what the admin
--       picks when activating it (Admin › Super Barfi), or 30 days for a HesabPay purchase, and a free code is
--       arranged on WhatsApp.
--   * public.discount_grant_end(from, unit, count)      the end of a plan that starts at `from` (no end = 9999-12-31,
--                                                      the same "no end" the app already reads).
--   * discount_quote / discount_check / discount_apply  also answer grant_unit and grant_count.
--   * A code that makes the plan FREE (final price 0) and has a duration is redeemed at once by discount_apply: the
--       plan is switched on for that duration (added after any time the learner already has), the use is recorded as
--       paid (0 AFN), and the answer says granted: true and until (ms). Example: a 100% Plus code with 30 days gives
--       30 days of free Plus. A free code with NO duration still waits for WhatsApp, as before.
--   * admin_super_add: a paid activation that uses a code with a duration ends after that duration (from now),
--       whatever end the form sent; a 'forever' code gives no end. The answer adds until, grant_unit, grant_count.
--   * fulfill_purchase (HesabPay, only where public.purchases exists): a purchase with such a code adds the code's
--       duration instead of 30 days.
--   * admin_discount_list answers grant_unit and grant_count; admin_discount_save takes p_grant_unit ('keep' by
--       default: an older app editing a code never clears its duration) and p_grant_count, checked on the server.
--
-- Tested by supabase/discount_durations.sql.test.ts. Rollback: supabase/rollback/0026_discount_code_durations_rollback.sql.

-- ---------- the duration on each code ----------
alter table public.discount_codes add column if not exists grant_unit text;
alter table public.discount_codes add column if not exists grant_count int;
do $$ begin
  alter table public.discount_codes add constraint discount_codes_grant_check check (
       (grant_unit is null and grant_count is null)
    or (grant_unit = 'forever' and grant_count is null)
    or (grant_unit = 'days' and grant_count between 1 and 3650)
    or (grant_unit = 'months' and grant_count between 1 and 120));
exception when duplicate_object then null; end $$;

-- The end of a plan that starts at p_from and lasts p_count days/months, or has no end. An end already at "no end"
-- stays there. Months are calendar months (31 Jan + 1 month = 28/29 Feb).
create or replace function public.discount_grant_end(p_from timestamptz, p_unit text, p_count int)
returns timestamptz
language sql immutable set search_path = '' as $$
  select case
    when p_unit = 'forever' or p_from >= timestamptz '9999-01-01 00:00:00+00' then timestamptz '9999-12-31 23:59:59+00'
    when p_unit = 'days'   and p_count between 1 and 3650 then p_from + make_interval(days => p_count)
    when p_unit = 'months' and p_count between 1 and 120  then p_from + make_interval(months => p_count)
    else null end;
$$;

-- ---------- the price, now with the code's duration ----------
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
                            'list', list, 'discount', off, 'final', greatest(0, list - off),
                            'grant_unit', c.grant_unit, 'grant_count', c.grant_count);
end $$;

-- Apply a code (as in 0025). A free code with a duration is redeemed at once: the plan is switched on for that
-- duration and the use is paid (0 AFN). Answers the quote, "redemption", and for a redeemed free code granted + until.
create or replace function public.discount_apply_for(p_user uuid, p_code text, p_plan text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  q jsonb;
  rid bigint;
  ends timestamptz;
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

  if rid is not null and (q->>'final')::numeric = 0 and q->>'grant_unit' is not null then
    perform pg_advisory_xact_lock(hashtextextended('plan-grant:' || p_user::text, 0));
    insert into public.entitlements (user_id) values (p_user) on conflict (user_id) do nothing;
    if p_plan = 'plus' then
      update public.entitlements
         set barfi_plus_until = public.discount_grant_end(greatest(coalesce(barfi_plus_until, now()), now()), q->>'grant_unit', (q->>'grant_count')::int),
             updated_at = now()
       where user_id = p_user returning barfi_plus_until into ends;
    else
      update public.entitlements
         set plus_until = public.discount_grant_end(greatest(coalesce(plus_until, now()), now()), q->>'grant_unit', (q->>'grant_count')::int),
             updated_at = now()
       where user_id = p_user returning plus_until into ends;
    end if;
    update public.discount_redemptions set status = 'paid', paid_at = now(), updated_at = now() where id = rid;
    return q || jsonb_build_object('redemption', rid, 'granted', true, 'until', floor(extract(epoch from ends) * 1000)::bigint);
  end if;
  return q || jsonb_build_object('redemption', rid);
end $$;

-- Mark the learner's applied code for a plan as paid (as in 0025), and say the code's duration.
create or replace function public.discount_mark_paid(p_user uuid, p_plan text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  r public.discount_redemptions;
  c public.discount_codes;
begin
  select * into r from public.discount_redemptions x
   where x.user_id = p_user and x.plan = p_plan and x.status = 'applied' and x.updated_at > now() - interval '30 days'
   order by x.updated_at desc limit 1 for update;
  if not found then return null; end if;
  update public.discount_redemptions set status = 'paid', paid_at = now(), updated_at = now() where id = r.id;
  select * into c from public.discount_codes x where x.code = r.code;
  return jsonb_build_object('code', r.code, 'final', r.final_afn, 'discount', r.discount_afn, 'list', r.list_afn,
                            'grant_unit', c.grant_unit, 'grant_count', c.grant_count);
end $$;

-- ---------- admin: codes with their duration ----------
drop function if exists public.admin_discount_list();
create or replace function public.admin_discount_list()
returns table (code text, kind text, value numeric, plans text[], max_uses int, expires_at timestamptz, active boolean,
               note text, created_by text, created_at timestamptz, updated_at timestamptz,
               uses bigint, users bigint, applied bigint, discount_total numeric, revenue numeric, last_used timestamptz,
               grant_unit text, grant_count int)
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
           max(r.paid_at) filter (where r.status = 'paid'),
           c.grant_unit, c.grant_count
      from public.discount_codes c left join public.discount_redemptions r on r.code = c.code
     group by c.code
     order by c.created_at desc;
end $$;

-- Create or edit a code (as in 0025) with its duration. p_grant_unit: 'days' | 'months' | 'forever' | null (the plan's
-- usual length, as before 0026) | 'keep' (the default: a new code gets none, an edited code keeps its own).
drop function if exists public.admin_discount_save(text, text, numeric, text[], int, timestamptz, boolean, text);
create or replace function public.admin_discount_save(p_code text, p_kind text, p_value numeric, p_plans text[],
                                                      p_max_uses int default null, p_expires_at timestamptz default null,
                                                      p_active boolean default true, p_note text default null,
                                                      p_grant_unit text default 'keep', p_grant_count int default null)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  cd text := public.discount_norm(p_code);
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  pl text[] := array(select distinct x from unnest(coalesce(p_plans, '{}'::text[])) x where x in ('super', 'plus') order by 1);
  keep boolean := p_grant_unit is not distinct from 'keep';
  gu text := case when p_grant_unit is not distinct from 'keep' then null else p_grant_unit end;
  gc int := case when p_grant_unit in ('days', 'months') then p_grant_count end;
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  if cd !~ '^[A-Z0-9][A-Z0-9_-]{2,31}$' then raise exception 'bad code' using errcode = '22023'; end if;
  if p_kind is null or p_kind not in ('percent', 'amount') then raise exception 'bad kind' using errcode = '22023'; end if;
  if p_value is null or p_value <= 0 or (p_kind = 'percent' and p_value > 100) then raise exception 'bad value' using errcode = '22023'; end if;
  if cardinality(pl) = 0 then raise exception 'choose a plan' using errcode = '22023'; end if;
  if p_max_uses is not null and p_max_uses < 1 then raise exception 'bad max uses' using errcode = '22023'; end if;
  if not keep and gu is not null and (gu not in ('days', 'months', 'forever')
       or (gu = 'days' and (gc is null or gc < 1 or gc > 3650))
       or (gu = 'months' and (gc is null or gc < 1 or gc > 120))) then
    raise exception 'bad duration' using errcode = '22023';
  end if;
  insert into public.discount_codes as c (code, kind, value, plans, max_uses, expires_at, active, note, created_by, grant_unit, grant_count)
    values (cd, p_kind, p_value, pl, p_max_uses, p_expires_at, coalesce(p_active, true), nullif(left(btrim(coalesce(p_note, '')), 300), ''), me, gu, gc)
  on conflict (code) do update set kind = excluded.kind, value = excluded.value, plans = excluded.plans, max_uses = excluded.max_uses,
    expires_at = excluded.expires_at, active = excluded.active, note = excluded.note,
    grant_unit = case when keep then c.grant_unit else excluded.grant_unit end,
    grant_count = case when keep then c.grant_count else excluded.grant_count end,
    updated_at = now();
end $$;

-- ---------- admin activation: a code's duration decides the end ----------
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
  ends timestamptz := p_until;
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
    if used is not null and used->>'grant_unit' is not null then
      -- super_members keeps "no end" as null.
      ends := case when used->>'grant_unit' = 'forever' then null
                   else public.discount_grant_end(now(), used->>'grant_unit', (used->>'grant_count')::int) end;
      used := used || jsonb_build_object('until', case when ends is null then null else floor(extract(epoch from ends) * 1000)::bigint end);
    end if;
  end if;
  insert into public.super_members as s (email, kind, amount_afn, note, until, added_by, plan)
    values (target, p_kind, case when p_kind = 'paid' then amt end, nullif(left(trim(coalesce(p_note, '')), 300), ''), ends, me, pl)
  on conflict (email) do update set kind = excluded.kind, amount_afn = excluded.amount_afn, note = excluded.note,
    until = excluded.until, added_by = excluded.added_by, plan = excluded.plan, updated_at = now();
  return used;
end $$;

-- ---------- HesabPay: the code's duration instead of 30 days (only where public.purchases exists) ----------
do $outer$ begin
  if to_regclass('public.purchases') is not null then
    execute $sql$
create or replace function public.fulfill_purchase(p_purchase uuid, p_transaction text, p_amount numeric)
returns text
language plpgsql security definer set search_path = '' as $fn$
declare
  p public.purchases%rowtype;
  gu text;
  gn int;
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

  -- The code used on this purchase decides how long the plan lasts (0026); none: 30 days.
  if p.discount_redemption is not null then
    select c.grant_unit, c.grant_count into gu, gn
      from public.discount_redemptions r join public.discount_codes c on c.code = r.code
     where r.id = p.discount_redemption and r.user_id = p.user_id;
  end if;

  insert into public.entitlements (user_id) values (p.user_id) on conflict (user_id) do nothing;
  if p.product = 'gems100' then
    update public.entitlements set paid_gems = paid_gems + 100, updated_at = now() where user_id = p.user_id;
  elsif p.product = 'plus30' then
    update public.entitlements
       set plus_until = case when gu is null then greatest(coalesce(plus_until, now()), now()) + interval '30 days'
                             else public.discount_grant_end(greatest(coalesce(plus_until, now()), now()), gu, gn) end,
           updated_at = now()
     where user_id = p.user_id;
  elsif p.product = 'bplus30' then
    update public.entitlements
       set barfi_plus_until = case when gu is null then greatest(coalesce(barfi_plus_until, now()), now()) + interval '30 days'
                                   else public.discount_grant_end(greatest(coalesce(barfi_plus_until, now()), now()), gu, gn) end,
           updated_at = now()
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
revoke all on function public.discount_grant_end(timestamptz, text, int) from public, anon, authenticated;
revoke all on function public.discount_quote(uuid, text, text) from public, anon, authenticated;
revoke all on function public.discount_apply_for(uuid, text, text) from public, anon, authenticated;
grant execute on function public.discount_apply_for(uuid, text, text) to service_role;
revoke all on function public.discount_mark_paid(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_discount_list() from public, anon;
grant execute on function public.admin_discount_list() to authenticated;
revoke all on function public.admin_discount_save(text, text, numeric, text[], int, timestamptz, boolean, text, text, int) from public, anon;
grant execute on function public.admin_discount_save(text, text, numeric, text[], int, timestamptz, boolean, text, text, int) to authenticated;
revoke all on function public.admin_super_add(text, text, timestamptz, numeric, text, text) from public, anon;
grant execute on function public.admin_super_add(text, text, timestamptz, numeric, text, text) to authenticated;
