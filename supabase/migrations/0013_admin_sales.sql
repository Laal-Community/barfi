-- Barfi admin page: sales reports from public.purchases (totals by status, revenue over time, top products and the
-- latest purchases with the buyer's email).
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0003_payments.sql and 0005_admin.sql.
-- Safe to run again: it only creates or replaces one function. It changes no table, policy or auth setting, and it
-- does not touch the payment flow (HesabPay checkout, webhook, fulfill_purchase): it only reads purchases.
--
-- Security (the same rules as 0005_admin.sql and 0012_admin_users.sql):
--   * SECURITY DEFINER, and it raises 42501 unless public.is_admin() says the caller is an admin.
--   * search_path is pinned; EXECUTE is revoked from public/anon and granted to authenticated only.
--   * Nothing here writes.
--
-- Money: revenue counts paid purchases only, at the amount HesabPay reported (paid_amount), or the product price
-- (amount_afn) when that is missing. Amounts are in afghani (AFN). Days, weeks (starting Monday) and months are UTC,
-- like admin_activity().

create or replace function public.admin_sales(p_days int default 90)
returns jsonb
language plpgsql stable security definer
set search_path = public, auth, pg_temp
as $$
declare
  n      int := least(greatest(coalesce(p_days, 90), 1), 730);
  since  timestamptz := (current_date - (least(greatest(coalesce(p_days, 90), 1), 730) - 1))::timestamptz;
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;

  with p as (
    select pu.*, coalesce(pu.paid_amount, pu.amount_afn) as revenue, coalesce(pu.paid_at, pu.created_at) as happened
      from public.purchases pu
  ),
  win as (select * from p where p.created_at >= since or (p.status = 'paid' and p.happened >= since))
  select jsonb_build_object(
    'days', n,
    'since', since,
    'at', now(),
    -- Every purchase ever, so the page can tell "no sales yet" from "none in this range".
    'all_time', (select jsonb_build_object(
        'count',   count(*),
        'paid',    count(*) filter (where status = 'paid'),
        'revenue', coalesce(sum(revenue) filter (where status = 'paid'), 0),
        'buyers',  count(distinct user_id) filter (where status = 'paid'))
      from p),
    -- In the range: started checkouts (created in the range) by status, and paid purchases (paid in the range).
    'totals', (select jsonb_build_object(
        'count',   count(*) filter (where created_at >= since),
        'paid',    count(*) filter (where status = 'paid' and happened >= since),
        'revenue', coalesce(sum(revenue) filter (where status = 'paid' and happened >= since), 0),
        'buyers',  count(distinct user_id) filter (where status = 'paid' and happened >= since),
        'average', coalesce(round(avg(revenue) filter (where status = 'paid' and happened >= since), 2), 0))
      from win),
    'by_status', (select coalesce(jsonb_agg(jsonb_build_object('status', s.status, 'count', coalesce(c.count, 0), 'amount', coalesce(c.amount, 0)) order by s.ord), '[]'::jsonb)
      from (values ('paid', 1), ('pending', 2), ('review', 3), ('failed', 4)) as s(status, ord)
      left join (select status, count(*) as count, sum(amount_afn) as amount from win where created_at >= since group by status) c on c.status = s.status),
    -- Paid revenue per day (every day of the range, zero on quiet days), per week and per month.
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('start', g.d::date, 'revenue', coalesce(r.revenue, 0), 'count', coalesce(r.count, 0)) order by g.d), '[]'::jsonb)
      from generate_series(current_date - (n - 1), current_date, interval '1 day') as g(d)
      left join (select (happened at time zone 'utc')::date as d, sum(revenue) as revenue, count(*) as count
                   from win where status = 'paid' and happened >= since group by 1) r on r.d = g.d::date),
    'weekly', (select coalesce(jsonb_agg(jsonb_build_object('start', w.start, 'revenue', w.revenue, 'count', w.count) order by w.start), '[]'::jsonb)
      from (select date_trunc('week', happened at time zone 'utc')::date as start, sum(revenue) as revenue, count(*) as count
              from win where status = 'paid' and happened >= since group by 1) w),
    'monthly', (select coalesce(jsonb_agg(jsonb_build_object('start', m.start, 'revenue', m.revenue, 'count', m.count) order by m.start), '[]'::jsonb)
      from (select date_trunc('month', happened at time zone 'utc')::date as start, sum(revenue) as revenue, count(*) as count
              from win where status = 'paid' and happened >= since group by 1) m),
    'top_products', (select coalesce(jsonb_agg(jsonb_build_object('product', t.product, 'count', t.count, 'revenue', t.revenue) order by t.revenue desc, t.count desc, t.product), '[]'::jsonb)
      from (select product, count(*) as count, sum(revenue) as revenue from win where status = 'paid' and happened >= since group by product) t),
    -- The 50 newest purchases of any status (not limited to the range), with the buyer's email.
    'recent', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', r.id, 'email', r.email, 'product', r.product, 'status', r.status, 'amount_afn', r.amount_afn,
          'paid_amount', r.paid_amount, 'transaction_id', r.transaction_id, 'created_at', r.created_at, 'paid_at', r.paid_at)
        order by r.created_at desc), '[]'::jsonb)
      from (select pu.id, u.email::text as email, pu.product, pu.status, pu.amount_afn, pu.paid_amount, pu.transaction_id, pu.created_at, pu.paid_at
              from public.purchases pu left join auth.users u on u.id = pu.user_id
             order by pu.created_at desc limit 50) r)
  ) into result;
  return result;
end;
$$;

revoke all on function public.admin_sales(int) from public, anon;
grant execute on function public.admin_sales(int) to authenticated;
