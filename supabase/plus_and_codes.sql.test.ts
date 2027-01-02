// Barfi Plus, discount codes, plan shields and plan badges (supabase/migrations/0025_barfi_plus_and_discount_codes.sql),
// applied with EVERY migration before it to a fresh in-memory Postgres (PGlite), the way the real project has them.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { PLAN_LIMITS } from "../api/_lib/tutor/plans";
import { PRODUCTS } from "../api/_lib/pay";
import { SUPER_PRICE_AFN, PLUS_PRICE_AFN } from "../src/lib/superPrice";

const DIR = new URL("./migrations/", import.meta.url);
const STUBS = `
  do $$ begin create role anon; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
  do $$ begin create role service_role; exception when duplicate_object then null; end $$;
  create schema if not exists extensions; create extension if not exists pgcrypto schema extensions;
  create schema if not exists auth;
  create table auth.users (id uuid primary key, email text, created_at timestamptz not null default now(), email_confirmed_at timestamptz,
    last_sign_in_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb);
  create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid, provider text, created_at timestamptz default now());
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select coalesce(auth.jwt()->>'role', 'anon') $$;
  grant usage on schema auth to authenticated, anon, service_role; grant usage on schema public to authenticated, anon, service_role;
  create schema if not exists cron; create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ select 1::bigint $$;
  create function cron.unschedule(a text) returns boolean language sql as $$ select true $$;
`;
export const migrationFiles = () => readdirSync(DIR).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
const clean = (sql: string) => sql.replace(/^create extension if not exists pg_cron;$/gm, "").replace(/create extension if not exists pgcrypto[^;]*;/g, "");
export async function freshDb(): Promise<PGlite> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(STUBS);
  for (const f of migrationFiles()) await db.exec(clean(readFileSync(new URL(f, DIR), "utf8")));
  return db;
}

const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ADMIN = u(1), FREE = u(2), SUP = u(3), PLUS = u(4), BUYER = u(5), B2 = u(6), B3 = u(7), APPPLUS = u(8);
const EMAIL: Record<string, string> = { [ADMIN]: "minanakwali@gmail.com", [FREE]: "free@x.af", [SUP]: "super@x.af", [PLUS]: "plus@x.af", [BUYER]: "buyer@x.af", [B2]: "b2@x.af", [B3]: "b3@x.af", [APPPLUS]: "app@x.af" };
let db: PGlite;
type Row = Record<string, unknown>;
async function as<T = Row>(user: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.query("select set_config('request.jwt.claims', $1, false)", [user ? JSON.stringify({ sub: user, email: EMAIL[user] }) : ""]);
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec("reset role"); }
}
const one = async <T = Row>(user: string | null, sql: string, params: unknown[] = []) => (await as<{ r: T }>(user, sql, params))[0].r;
const fails = async (p: Promise<unknown>, re: RegExp) => { const e = await p.then(() => null, (err: Error) => err); expect(e?.message ?? "no error").toMatch(re); };
const quota = (user: string, kind: string, take = false) => one(user, "select public.tutor_quota($1, $2) as r", [kind, take]);
const grant = (email: string, plan: string, kind = "gift", amount: number | null = null, until = "now() + interval '30 days'") =>
  one(ADMIN, `select public.admin_super_add($1, $2, ${until}, $3, null, $4) as r`, [email, kind, amount, plan]);

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`insert into auth.users (id, email) values ${Object.entries(EMAIL).map(([id, e]) => `('${id}', '${e}')`).join(", ")};
    insert into public.admins (email) values ('minanakwali@gmail.com') on conflict do nothing;`);
  await grant("super@x.af", "super");
  await grant("plus@x.af", "plus");
}, 60_000);

describe("the whole migration chain", () => {
  it("0025 (and every migration after it) runs again on top of itself (idempotent)", async () => {
    for (const f of migrationFiles().filter((f) => f >= "0025_")) await db.exec(readFileSync(new URL(f, DIR), "utf8"));
    expect((await db.query("select count(*)::int as n from public.super_members")).rows[0]).toEqual({ n: 2 });
  });
  it("prices match the app and HesabPay", async () => {
    expect((await db.query<{ s: string; p: string }>("select public.barfi_plan_price('super') as s, public.barfi_plan_price('plus') as p")).rows[0])
      .toEqual({ s: String(SUPER_PRICE_AFN), p: String(PLUS_PRICE_AFN) });
    expect(PLUS_PRICE_AFN).toBe(49);
    expect(PRODUCTS.bplus30.price).toBe(PLUS_PRICE_AFN);
  });
});

describe("Barfi Plus", () => {
  it("is its own plan: never Super", async () => {
    expect(await one(PLUS, "select public.my_super() as r")).toMatchObject({ plan: "plus", active: false, plus_active: true, until: null });
    expect(await one(SUP, "select public.my_super() as r")).toMatchObject({ plan: "super", active: true, plus_active: false });
    expect(await one(FREE, "select public.my_super() as r")).toMatchObject({ plan: "free", active: false, plus_active: false });
  });
  it("has 2 calls of 5 minutes and 15 messages a day; Super and free keep theirs", async () => {
    expect(await quota(PLUS, "call")).toMatchObject({ plan: "plus", limit: PLAN_LIMITS.plus.callsPerDay, call_seconds: PLAN_LIMITS.plus.callSeconds });
    expect(PLAN_LIMITS.plus).toMatchObject({ callsPerDay: 2, callSeconds: 300, chatPerWindow: 15 });
    for (let i = 0; i < 15; i++) expect(await quota(PLUS, "chat", true)).toMatchObject({ ok: true, plan: "plus" });
    expect(await quota(PLUS, "chat", true)).toMatchObject({ ok: false, remaining: 0, limit: 15 });
    expect(await quota(SUP, "chat")).toMatchObject({ plan: "super", limit: PLAN_LIMITS.super.chatPerWindow });
    expect(await quota(FREE, "call")).toMatchObject({ plan: "free", limit: 1, call_seconds: 120 });
  });
  it("badges: Super blue, Plus gray, free none", async () => {
    const rows = await as<{ id: string; plan: string }>(FREE, "select * from public.plan_badges($1::uuid[]) order by plan", [[FREE, SUP, PLUS]]);
    expect(rows).toEqual([{ id: PLUS, plan: "plus" }, { id: SUP, plan: "super" }]);
    const sb = await as<{ super_badges: string }>(FREE, "select * from public.super_badges($1::uuid[])", [[FREE, SUP, PLUS]]);
    expect(sb.map((r) => r.super_badges)).toEqual([SUP]);
  });
  it("Plus bought in the app counts as Plus, and Super wins when both run", async () => {
    await db.exec(`insert into public.entitlements (user_id, barfi_plus_until) values ('${APPPLUS}', now() + interval '30 days')`);
    expect(await one(APPPLUS, "select public.my_super() as r")).toMatchObject({ plan: "plus" });
    await db.exec(`update public.entitlements set plus_until = now() + interval '3 days' where user_id = '${APPPLUS}'`);
    expect(await one(APPPLUS, "select public.my_super() as r")).toMatchObject({ plan: "super", plus_active: true });
    await db.exec(`update public.entitlements set plus_until = null where user_id = '${APPPLUS}'`);
  });
  it("the Super-link free month is still Super for a Plus learner (barfi_super_until ignores Plus)", async () => {
    expect((await db.query(`select public.barfi_super_until('${PLUS}') as s`)).rows[0]).toEqual({ s: null });
    await db.exec(`insert into public.pro_invite_rewards (user_id, super_from, super_until) values ('${B3}', now(), now() + interval '1 month')`);
    await grant("b3@x.af", "plus");
    expect(await one(B3, "select public.my_super() as r")).toMatchObject({ plan: "super", plus_active: true });
  });
  it("the save check allows Plus's bigger energy bar and still caps the free plan", async () => {
    const save = (user: string, value: number, at = Date.now()) => one<Row>(user, "select public.save_progress($1::jsonb) as r", [JSON.stringify({ energy: { value, at } })]);
    const ago18h = Date.now() - 18 * 3600_000 - 60_000;
    const stored = async (user: string) => (await db.query<{ v: number }>(`select (data->'energy'->>'value')::int as v from public.progress where user_id = '${user}'`)).rows[0].v;
    // 18 hours after 30: Plus has refilled to 60 (twice the bar), free only to 30 (+5 margin)
    await save(PLUS, 30, ago18h); await save(PLUS, 60);
    expect(await stored(PLUS)).toBe(60);
    await save(FREE, 30, ago18h); await save(FREE, 60);
    expect(await stored(FREE)).toBe(35);
    // Plus cannot jump faster than its own refill either
    await save(PLUS, 0); await save(PLUS, 60);
    expect(await stored(PLUS)).toBe(5);
  });
  it("only admins grant plans; a bad plan is refused", async () => {
    await fails(as(FREE, "select public.admin_super_add('x@y.af', 'gift', null, null, null, 'plus')"), /not an admin/);
    await fails(as(ADMIN, "select public.admin_super_add('x@y.af', 'gift', null, null, null, 'gold')"), /super or plus/);
    const list = await as<{ email: string; plan: string }>(ADMIN, "select email, plan from public.admin_super_list() order by email");
    expect(list).toEqual(expect.arrayContaining([{ email: "plus@x.af", plan: "plus" }, { email: "super@x.af", plan: "super" }, { email: "app@x.af", plan: "plus" }]));
  });
});

describe("streak shields with a plan", () => {
  it("Super gives 2 once per period, Plus 1, free none; a renewal gives them again", async () => {
    const s1 = await one<Row[]>(SUP, "select public.claim_plan_freezes() as r");
    expect(s1).toHaveLength(1);
    expect(s1[0]).toMatchObject({ plan: "super", freezes: 2 });
    expect(await one<Row[]>(SUP, "select public.claim_plan_freezes() as r")).toEqual(s1);
    const p1 = await one<Row[]>(PLUS, "select public.claim_plan_freezes() as r");
    expect(p1).toHaveLength(1);
    expect(p1[0]).toMatchObject({ plan: "plus", freezes: 1 });
    expect(await one<Row[]>(FREE, "select public.claim_plan_freezes() as r")).toEqual([]);
    await grant("super@x.af", "super", "paid", 99, "now() + interval '60 days'");
    const s2 = await one<Row[]>(SUP, "select public.claim_plan_freezes() as r");
    expect(s2).toHaveLength(2);
    expect(new Set(s2.map((g) => g.id)).size).toBe(2);
  });
  it("needs a signed-in learner", async () => {
    await fails(as(null, "select public.claim_plan_freezes()"), /permission denied|sign in/);
  });
});

describe("discount codes", () => {
  const save = (code: string, kind: string, value: number, plans: string[], max: number | null = null, exp = "null", active = true) =>
    as(ADMIN, `select public.admin_discount_save($1, $2, $3, $4::text[], $5, ${exp}, $6, 'test')`, [code, kind, value, plans, max, active]);
  const check = (user: string, code: string, plan: string) => one<Row>(user, "select public.discount_check($1, $2) as r", [code, plan]);
  const apply = (user: string, code: string, plan: string) => one<Row>(user, "select public.discount_apply($1, $2) as r", [code, plan]);

  beforeAll(async () => {
    await save("NOWRUZ20", "percent", 20, ["super", "plus"]);
    await save("PLUS10", "amount", 10, ["plus"]);
    await save("BIG", "amount", 500, ["super"]);
    await save("ONE", "percent", 50, ["super"], 1);
    await save("OLD", "percent", 10, ["super"], null, "now() - interval '1 day'");
    await save("OFF", "percent", 10, ["super"], null, "null", false);
  });

  it("only admins make codes, and bad codes are refused", async () => {
    await fails(as(FREE, "select public.admin_discount_save('X1X', 'percent', 5, array['super'])"), /not an admin/);
    await fails(save("A", "percent", 5, ["super"]), /bad code/);
    await fails(save("TOOMUCH", "percent", 101, ["super"]), /bad value/);
    await fails(save("NOPLAN", "percent", 5, []), /choose a plan/);
    await fails(save("NEG", "amount", -5, ["super"]), /bad value/);
  });
  it("percent and fixed AFN, per plan, typed any way", async () => {
    expect(await check(FREE, " nowruz20 ", "super")).toMatchObject({ ok: true, list: 99, discount: 20, final: 79 });
    expect(await check(FREE, "NOWRUZ20", "plus")).toMatchObject({ ok: true, list: 49, discount: 10, final: 39 });
    expect(await check(FREE, "PLUS10", "plus")).toMatchObject({ ok: true, final: 39 });
    expect(await check(FREE, "PLUS10", "super")).toMatchObject({ ok: false, reason: "wrong_plan" });
  });
  it("never below 0", async () => {
    expect(await check(FREE, "BIG", "super")).toMatchObject({ ok: true, discount: 99, final: 0 });
  });
  it("unknown, expired and turned-off codes", async () => {
    expect(await check(FREE, "NOPE", "super")).toMatchObject({ ok: false, reason: "not_found" });
    expect(await check(FREE, "OLD", "super")).toMatchObject({ ok: false, reason: "expired" });
    expect(await check(FREE, "OFF", "super")).toMatchObject({ ok: false, reason: "inactive" });
    expect(await check(FREE, "NOWRUZ20", "gold")).toMatchObject({ ok: false, reason: "bad_plan" });
  });
  it("max uses, and one use per learner", async () => {
    expect(await apply(BUYER, "ONE", "super")).toMatchObject({ ok: true, discount: 50, final: 49 }); // 50% of 99 rounds to 50 off
    expect(await check(B2, "ONE", "super")).toMatchObject({ ok: false, reason: "used_up" });
    expect(await check(BUYER, "ONE", "super")).toMatchObject({ ok: true }); // their own place
    // the admin activates Super as paid: the code becomes paid and the amount is its final price
    expect(await grant("buyer@x.af", "super", "paid")).toMatchObject({ code: "ONE", final: 49 });
    expect((await as<{ amount_afn: string }>(ADMIN, "select amount_afn from public.admin_super_list() where email = 'buyer@x.af'"))[0].amount_afn).toBe("49.00");
    expect(await check(BUYER, "ONE", "super")).toMatchObject({ ok: false, reason: "already_used" });
    expect(await apply(BUYER, "ONE", "super")).toMatchObject({ ok: false, reason: "already_used" });
  });
  it("a second code for the same plan replaces the unpaid first one", async () => {
    await apply(B2, "NOWRUZ20", "plus");
    await apply(B2, "PLUS10", "plus");
    const rows = (await db.query<{ code: string; status: string }>(`select code, status from public.discount_redemptions where user_id = '${B2}' order by code`)).rows;
    expect(rows).toEqual([{ code: "NOWRUZ20", status: "cancelled" }, { code: "PLUS10", status: "applied" }]);
  });
  it("learners cannot read the tables directly", async () => {
    await fails(as(FREE, "select * from public.discount_codes"), /permission denied/);
    await fails(as(FREE, "select * from public.discount_redemptions"), /permission denied/);
    await fails(as(FREE, "select public.discount_quote($1, 'NOWRUZ20', 'super')", [FREE]), /permission denied/);
  });
  it("admin stats per code: uses, learners, applied, total discount, revenue, last used", async () => {
    await grant("b2@x.af", "plus", "paid");
    const list = await as<Row>(ADMIN, "select * from public.admin_discount_list()");
    const one = list.find((r) => r.code === "ONE")!, p10 = list.find((r) => r.code === "PLUS10")!, nw = list.find((r) => r.code === "NOWRUZ20")!;
    expect(one).toMatchObject({ uses: 1, users: 1, applied: 0, discount_total: "50.00", revenue: "49.00" });
    expect(one.last_used).toBeTruthy();
    expect(p10).toMatchObject({ uses: 1, users: 1, discount_total: "10.00", revenue: "39.00" });
    expect(nw).toMatchObject({ uses: 0, applied: 0 });
    await fails(as(FREE, "select * from public.admin_discount_list()"), /not an admin/);
  });
  it("turning a code off stops it", async () => {
    await as(ADMIN, "select public.admin_discount_set_active('nowruz20', false)");
    expect(await check(FREE, "NOWRUZ20", "super")).toMatchObject({ ok: false, reason: "inactive" });
    await as(ADMIN, "select public.admin_discount_set_active('NOWRUZ20', true)");
  });
  it("HesabPay: a Plus purchase with a code is paid once and marks the code paid", async () => {
    const q = await one<Row>(B3, "select public.discount_apply('NOWRUZ20', 'plus') as r");
    const order = "00000000-0000-4000-8000-0000000000ff";
    await db.exec(`insert into public.purchases (id, user_id, product, amount_afn, discount_redemption) values ('${order}', '${B3}', 'bplus30', ${q.final}, ${q.redemption})`);
    expect((await db.query<{ r: string }>(`select public.fulfill_purchase('${order}', 'tx-1', ${q.final}) as r`)).rows[0].r).toBe("fulfilled");
    expect((await db.query<{ r: string }>(`select public.fulfill_purchase('${order}', 'tx-1', ${q.final}) as r`)).rows[0].r).toBe("duplicate");
    expect((await db.query<{ s: string }>(`select status as s from public.discount_redemptions where id = ${q.redemption}`)).rows[0].s).toBe("paid");
    expect((await db.query<{ ok: boolean }>(`select barfi_plus_until > now() + interval '29 days' as ok from public.entitlements where user_id = '${B3}'`)).rows[0].ok).toBe(true);
  });
});

describe("rollback", () => {
  it("undoes 0025 cleanly (Super stays, Plus and codes go) and 0025 runs again after it", async () => {
    await db.exec(readFileSync(new URL("../rollback/0025_barfi_plus_and_discount_codes_rollback.sql", DIR), "utf8"));
    expect(await one(SUP, "select public.my_super() as r")).toMatchObject({ active: true });
    expect(await one(PLUS, "select public.my_super() as r")).toMatchObject({ active: false });
    expect((await db.query("select to_regclass('public.discount_codes') as t")).rows[0]).toEqual({ t: null });
    await fails(as(FREE, "select public.claim_plan_freezes()"), /does not exist/);
    expect(await quota(SUP, "chat")).toMatchObject({ plan: "super", limit: 30 });
    await db.exec(readFileSync(new URL("0025_barfi_plus_and_discount_codes.sql", DIR), "utf8"));
    expect(await one(SUP, "select public.my_super() as r")).toMatchObject({ plan: "super" });
    expect(await one(PLUS, "select public.my_super() as r")).toMatchObject({ plan: "free" }); // the Plus grant was removed
  });
});
