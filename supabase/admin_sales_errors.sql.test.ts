// Sales reports and error monitoring as the server runs them: supabase/migrations/0013_admin_sales.sql and
// 0014_client_errors.sql, with 0005_admin.sql (is_admin) and the purchases table of 0003_payments.sql, in an in-memory
// Postgres (PGlite) on a small stand-in for Supabase's auth schema and roles.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const read = (p: string) => readFileSync(new URL(`./migrations/${p}`, import.meta.url), "utf8");
const STUBS = `
  do $$ begin create role anon; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
  do $$ begin create role service_role; exception when duplicate_object then null; end $$;
  create schema if not exists auth;
  create table auth.users (id uuid primary key, email text, created_at timestamptz not null default now(),
    last_sign_in_at timestamptz, raw_app_meta_data jsonb);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
`;
const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b";
const ADMIN = "minanakwali@gmail.com";
let db: PGlite;

async function as(claims: Record<string, string> | null, sql: string, params: unknown[] = []) {
  await db.exec(`select set_config('request.jwt.claims', '${claims ? JSON.stringify(claims) : ""}', false)`);
  return db.query<Record<string, unknown>>(sql, params);
}
const admin = { email: ADMIN, sub: A }, learner = { email: "b@example.com", sub: B };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  await db.exec(read("0003_payments.sql"));
  await db.exec(read("0005_admin.sql"));
  await db.exec(read("0013_admin_sales.sql"));
  await db.exec(read("0014_client_errors.sql"));
  // Run twice: the migrations must be safe to run again.
  await db.exec(read("0013_admin_sales.sql"));
  await db.exec(read("0014_client_errors.sql"));
  await db.exec(`insert into auth.users (id, email) values ('${A}', '${ADMIN}'), ('${B}', 'b@example.com');`);
});

describe("admin_sales()", () => {
  it("refuses anyone who is not an admin", async () => {
    await expect(as(learner, "select public.admin_sales(30)")).rejects.toThrow(/not an admin/);
    await expect(as(null, "select public.admin_sales(30)")).rejects.toThrow(/not an admin/);
  });

  it("answers with zeros and empty lists when nothing was sold", async () => {
    const { rows } = await as(admin, "select public.admin_sales(7) as s");
    const s = rows[0].s as Record<string, any>;
    expect(s.all_time).toEqual({ count: 0, paid: 0, revenue: 0, buyers: 0 });
    expect(s.totals).toMatchObject({ count: 0, paid: 0, revenue: 0 });
    expect(s.daily).toHaveLength(7);
    expect(s.daily.every((d: { revenue: number }) => d.revenue === 0)).toBe(true);
    expect(s.by_status.map((x: { status: string }) => x.status)).toEqual(["paid", "pending", "review", "failed"]);
    expect(s.recent).toEqual([]);
    expect(s.top_products).toEqual([]);
  });

  it("totals paid revenue by day, week, month and product, and lists the newest purchases with emails", async () => {
    await db.exec(`
      insert into public.purchases (user_id, product, amount_afn, status, paid_amount, created_at, paid_at, transaction_id) values
        ('${B}', 'gems100', 50, 'paid', 50, now() - interval '1 hour', now() - interval '1 hour', 't1'),
        ('${B}', 'plus30', 200, 'paid', 210, now() - interval '2 days', now() - interval '2 days', 't2'),
        ('${A}', 'gems100', 50, 'paid', null, now() - interval '3 days', now() - interval '3 days', 't3'),
        ('${A}', 'plus30', 200, 'pending', null, now() - interval '10 minutes', null, null),
        ('${B}', 'gems100', 50, 'failed', null, now() - interval '1 day', null, null),
        ('${B}', 'plus30', 200, 'review', 100, now() - interval '1 day', null, 't4'),
        ('${B}', 'plus30', 200, 'paid', 200, now() - interval '400 days', now() - interval '400 days', 't5');
    `);
    const s = (await as(admin, "select public.admin_sales(30) as s")).rows[0].s as Record<string, any>;
    expect(s.all_time).toEqual({ count: 7, paid: 4, revenue: 510, buyers: 2 });
    expect(s.totals).toMatchObject({ count: 6, paid: 3, revenue: 310, buyers: 2 });
    const st = Object.fromEntries(s.by_status.map((x: { status: string; count: number }) => [x.status, x.count]));
    expect(st).toEqual({ paid: 3, pending: 1, review: 1, failed: 1 });
    expect(s.daily).toHaveLength(30);
    expect(s.daily.reduce((a: number, d: { revenue: number }) => a + Number(d.revenue), 0)).toBe(310);
    expect(s.weekly.reduce((a: number, d: { revenue: number }) => a + Number(d.revenue), 0)).toBe(310);
    expect(s.monthly.reduce((a: number, d: { count: number }) => a + d.count, 0)).toBe(3);
    expect(s.top_products).toEqual([{ product: "plus30", count: 1, revenue: 210 }, { product: "gems100", count: 2, revenue: 100 }]);
    expect(s.recent).toHaveLength(7);
    expect(s.recent[0]).toMatchObject({ product: "plus30", status: "pending", email: ADMIN });
    expect(s.recent.at(-1)).toMatchObject({ transaction_id: "t5", email: "b@example.com" });
  });

  it("keeps at most 50 recent purchases and caps the range", async () => {
    await db.exec(`insert into public.purchases (user_id, product, amount_afn, status, created_at)
      select '${B}', 'gems100', 50, 'failed', now() - (g || ' minutes')::interval from generate_series(20, 80) g;`);
    const s = (await as(admin, "select public.admin_sales(5000) as s")).rows[0].s as Record<string, any>;
    expect(s.recent).toHaveLength(50);
    expect(s.days).toBe(730);
    expect(s.daily).toHaveLength(730);
  });

  it("learners still see only their own purchases", async () => {
    await db.exec("set role authenticated");
    try {
      const mine = await as(learner, "select count(*)::int as n from public.purchases");
      expect(mine.rows[0].n).toBeGreaterThan(0);
      const admins = await as(admin, "select count(*)::int as n from public.purchases where user_id = $1", [B]);
      expect(admins.rows[0].n).toBe(0);
    } finally { await db.exec("reset role"); }
  });
});

describe("log_client_error() and admin_errors()", () => {
  const log = (claims: Record<string, string> | null, msg: string, extra = "null, '/', '0.18.0', 'web', 'UA', 'onerror'") =>
    as(claims, `select public.log_client_error($1, ${extra}) as r`, [msg]).then((r) => r.rows[0].r);

  it("records a report with the caller's own user id, and counts repeats on one row", async () => {
    expect(await log(learner, "TypeError: x is undefined")).toBe("logged");
    expect(await log(learner, "TypeError: x is undefined")).toBe("logged");
    expect(await log(null, "TypeError: x is undefined")).toBe("logged");
    const { rows } = await db.query<{ count: number; user_id: string; platform: string }>("select count, user_id, platform from public.client_errors where message = 'TypeError: x is undefined'");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ count: 3, user_id: B, platform: "web" });
  });

  it("cuts long text and ignores empty messages and unknown platforms", async () => {
    const long = "m".repeat(2000);
    expect(await log(null, long, `repeat('s', 9000), repeat('r', 900), repeat('v', 99), 'ios', repeat('u', 999), 'react'`)).toBe("logged");
    const { rows } = await db.query<Record<string, string>>("select * from public.client_errors where source = 'react'");
    expect(rows[0].message.length).toBe(500);
    expect(rows[0].stack.length).toBe(4000);
    expect(rows[0].route.length).toBe(200);
    expect(rows[0].app_version.length).toBe(40);
    expect(rows[0].user_agent.length).toBe(300);
    expect(rows[0].platform).toBe("web");
    expect(await log(null, "   ")).toBe("ignored");
  });

  it("drops a report of the same error beyond 30 a minute", async () => {
    const out: unknown[] = [];
    for (let i = 0; i < 35; i++) out.push(await log(null, "loop error"));
    expect(out.filter((r) => r === "logged")).toHaveLength(30);
    expect(out.filter((r) => r === "limited")).toHaveLength(5);
    const { rows } = await db.query<{ count: number }>("select count from public.client_errors where message = 'loop error'");
    expect(rows[0].count).toBe(30);
  });

  it("drops new errors beyond 120 a minute across everyone", async () => {
    const before = (await db.query<{ n: number }>("select count(*)::int as n from public.client_errors")).rows[0].n;
    const out: unknown[] = [];
    for (let i = 0; i < 130; i++) out.push(await log(null, `flood ${i}`));
    const after = (await db.query<{ n: number }>("select count(*)::int as n from public.client_errors")).rows[0].n;
    expect(after).toBe(120);
    expect(out.filter((r) => r === "limited").length).toBe(130 - (120 - before));
    // An error already seen today is still counted.
    expect(await log(learner, "TypeError: x is undefined")).toBe("logged");
  });

  it("is not readable or writable by learners or anonymous visitors", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      try {
        await expect(db.query("select * from public.client_errors")).rejects.toThrow(/permission denied/);
        await expect(db.query("insert into public.client_errors (fingerprint, message) values ('x', 'y')")).rejects.toThrow(/permission denied/);
        await expect(as(learner, "select * from public.admin_errors(7)")).rejects.toThrow(/not an admin|permission denied/);
        // …but they can report.
        expect(await log(null, "TypeError: x is undefined")).toBe("logged");
      } finally { await db.exec("reset role"); }
    }
  });

  it("lists errors grouped, most recent first, for admins only", async () => {
    await expect(as(learner, "select * from public.admin_errors(7)")).rejects.toThrow(/not an admin/);
    await db.exec(`update public.client_errors set last_seen = now() + interval '1 minute' where message = 'loop error'`);
    const { rows } = await as(admin, "select * from public.admin_errors(7)");
    expect(rows.length).toBeLessThanOrEqual(200);
    expect(rows[0]).toMatchObject({ message: "loop error", count: 30, days: 1, route: "/", app_version: "0.18.0" });
    const t = rows.find((r) => r.message === "TypeError: x is undefined")!;
    expect(Number(t.count)).toBe(6);
    expect(t.users).toBe(1);
  });
});
