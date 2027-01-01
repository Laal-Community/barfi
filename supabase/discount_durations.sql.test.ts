// How long a discount code's plan lasts (supabase/migrations/0026_discount_code_durations.sql), applied with EVERY
// migration before it to a fresh in-memory Postgres (PGlite), and once more on a database that never ran 0003 (no
// public.purchases), like Barfi's production database.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const DIR = new URL("./migrations/", import.meta.url);
// The same stand-ins for Supabase's roles, auth schema and pg_cron as plus_and_codes.sql.test.ts (read from it, so the
// two never drift; importing that file would run its tests here too).
const STUBS = readFileSync(new URL("./plus_and_codes.sql.test.ts", import.meta.url), "utf8").match(/const STUBS = `([\s\S]*?)`;/)![1];
const migrationFiles = () => readdirSync(DIR).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
const clean = (sql: string) => sql.replace(/^create extension if not exists pg_cron;$/gm, "").replace(/create extension if not exists pgcrypto[^;]*;/g, "");
async function freshDb(skip: string[] = []): Promise<PGlite> {
  const d = new PGlite({ extensions: { pgcrypto } });
  await d.exec(STUBS);
  for (const f of migrationFiles().filter((f) => !skip.includes(f))) await d.exec(clean(readFileSync(new URL(f, DIR), "utf8")));
  return d;
}
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ADMIN = u(1), L1 = u(11), L2 = u(12), L3 = u(13), L4 = u(14), L5 = u(15), L6 = u(16), L7 = u(17);
const EMAIL: Record<string, string> = { [ADMIN]: "minanakwali@gmail.com", [L1]: "l1@x.af", [L2]: "l2@x.af", [L3]: "l3@x.af", [L4]: "l4@x.af", [L5]: "l5@x.af", [L6]: "l6@x.af", [L7]: "l7@x.af" };
const DAY = 86_400_000;
type Row = Record<string, unknown>;
let db: PGlite;

async function as<T = Row>(user: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.query("select set_config('request.jwt.claims', $1, false)", [user ? JSON.stringify({ sub: user, email: EMAIL[user] }) : ""]);
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec("reset role"); }
}
const one = async <T = Row>(user: string | null, sql: string, params: unknown[] = []) => (await as<{ r: T }>(user, sql, params))[0].r;
const fails = async (p: Promise<unknown>, re: RegExp) => { const e = await p.then(() => null, (err: Error) => err); expect(e?.message ?? "no error").toMatch(re); };
const save = (code: string, kind: string, value: number, plans: string[], unit: string | null | undefined, count: number | null = null) =>
  unit === undefined
    ? as(ADMIN, "select public.admin_discount_save($1, $2, $3, $4::text[], null, null, true, 'test')", [code, kind, value, plans])
    : as(ADMIN, "select public.admin_discount_save($1, $2, $3, $4::text[], null, null, true, 'test', $5, $6)", [code, kind, value, plans, unit, count]);
const apply = (user: string, code: string, plan: string) => one<Row>(user, "select public.discount_apply($1, $2) as r", [code, plan]);
const codeRow = async (code: string) => (await as<Row>(ADMIN, "select * from public.admin_discount_list() where code = $1", [code]))[0];
const plusUntil = async (user: string) => Number((await one<Row>(user, "select public.my_super() as r")).plus_until);
const daysFromNow = (ms: number) => Math.round((ms - Date.now()) / DAY);

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`insert into auth.users (id, email) values ${Object.entries(EMAIL).map(([id, e]) => `('${id}', '${e}')`).join(", ")};
    insert into public.admins (email) values ('minanakwali@gmail.com') on conflict do nothing;`);
}, 60_000);

describe("a code's duration", () => {
  it("is saved with the code, checked on the server, and shown in the admin list", async () => {
    await save("PLUS30FREE", "percent", 100, ["plus"], "days", 30);
    await save("SUPER3M", "percent", 20, ["super"], "months", 3);
    await save("FOREVER", "percent", 100, ["super", "plus"], "forever", 7); // a count with 'forever' is ignored
    expect(await codeRow("PLUS30FREE")).toMatchObject({ grant_unit: "days", grant_count: 30 });
    expect(await codeRow("SUPER3M")).toMatchObject({ grant_unit: "months", grant_count: 3 });
    expect(await codeRow("FOREVER")).toMatchObject({ grant_unit: "forever", grant_count: null });
    await fails(save("BADD0", "percent", 10, ["plus"], "days", 0), /bad duration/);
    await fails(save("BADD1", "percent", 10, ["plus"], "days", 3651), /bad duration/);
    await fails(save("BADM", "percent", 10, ["plus"], "months", 121), /bad duration/);
    await fails(save("BADN", "percent", 10, ["plus"], "days", null), /bad duration/);
    await fails(save("BADU", "percent", 10, ["plus"], "weeks", 2), /bad duration/);
    await fails(as(L1, "select public.admin_discount_save('HACK1', 'percent', 100, array['plus'], null, null, true, null, 'forever', null)"), /not an admin/);
  });
  it("a code saved the old way (8 arguments) has none, and editing the old way keeps the duration", async () => {
    await save("LEGACY", "percent", 100, ["plus"], undefined);
    expect(await codeRow("LEGACY")).toMatchObject({ grant_unit: null, grant_count: null });
    await save("SUPER3M", "percent", 25, ["super"], undefined);
    expect(await codeRow("SUPER3M")).toMatchObject({ value: "25.00", grant_unit: "months", grant_count: 3 });
    await save("SUPER3M", "percent", 20, ["super"], null); // explicit null clears it
    expect(await codeRow("SUPER3M")).toMatchObject({ grant_unit: null, grant_count: null });
    await save("SUPER3M", "percent", 20, ["super"], "months", 3);
  });
  it("the price answer says the duration", async () => {
    expect(await one(L1, "select public.discount_check('SUPER3M', 'super') as r")).toMatchObject({ ok: true, final: 79, grant_unit: "months", grant_count: 3 });
    expect(await one(L1, "select public.discount_check('LEGACY', 'plus') as r")).toMatchObject({ ok: true, final: 0, grant_unit: null });
  });
});

describe("redemption", () => {
  it("a 100% Plus code with 30 days gives 30 days of free Plus at once, once", async () => {
    const q = await apply(L1, "PLUS30FREE", "plus");
    expect(q).toMatchObject({ ok: true, final: 0, granted: true });
    expect(daysFromNow(Number(q.until))).toBe(30);
    const me = await one<Row>(L1, "select public.my_super() as r");
    expect(me).toMatchObject({ plan: "plus", plus_active: true, active: false });
    expect(daysFromNow(Number(me.plus_until))).toBe(30);
    expect(await apply(L1, "PLUS30FREE", "plus")).toMatchObject({ ok: false, reason: "already_used" });
    expect(await codeRow("PLUS30FREE")).toMatchObject({ uses: 1, users: 1, applied: 0, revenue: "0.00", discount_total: "49.00" });
  });
  it("adds after the time the learner already has", async () => {
    await save("PLUS10D", "percent", 100, ["plus"], "days", 10);
    expect(await apply(L1, "PLUS10D", "plus")).toMatchObject({ granted: true });
    expect(daysFromNow(await plusUntil(L1))).toBe(40);
  });
  it("months are calendar months, and 'forever' has no end (Super)", async () => {
    await save("PLUS2M", "percent", 100, ["plus"], "months", 2);
    const q = await apply(L2, "PLUS2M", "plus");
    const expected = (await db.query<{ ms: string }>("select floor(extract(epoch from now() + interval '2 months') * 1000)::bigint as ms")).rows[0].ms;
    expect(Math.abs(Number(q.until) - Number(expected))).toBeLessThan(5_000);
    const f = await apply(L3, "FOREVER", "super");
    expect(f).toMatchObject({ granted: true, until: 253402300799000 });
    expect(await one(L3, "select public.my_super() as r")).toMatchObject({ plan: "super", active: true, until: 253402300799000 });
  });
  it("a free code with NO duration keeps today's behaviour: nothing switched on, waits for WhatsApp", async () => {
    const q = await apply(L4, "LEGACY", "plus");
    expect(q).toMatchObject({ ok: true, final: 0 });
    expect(q.granted).toBeUndefined();
    expect(await one(L4, "select public.my_super() as r")).toMatchObject({ plan: "free" });
    expect(await codeRow("LEGACY")).toMatchObject({ applied: 1, uses: 0 });
  });
  it("a paid code with a duration decides the end when the admin activates it", async () => {
    expect(await apply(L5, "SUPER3M", "super")).toMatchObject({ ok: true, final: 79 });
    expect((await apply(L5, "SUPER3M", "super")).granted).toBeUndefined(); // not free: nothing switched on yet
    const used = await one<Row>(ADMIN, "select public.admin_super_add('l5@x.af', 'paid', now() + interval '30 days', null, null, 'super') as r");
    expect(used).toMatchObject({ code: "SUPER3M", final: 79, grant_unit: "months", grant_count: 3 });
    const m = (await db.query<{ d: number }>("select round(extract(epoch from until - now()) / 86400) as d from public.super_members where email = 'l5@x.af'")).rows;
    expect(Number(m[0].d)).toBeGreaterThanOrEqual(89);
    expect(Number(m[0].d)).toBeLessThanOrEqual(92);
  });
  it("a paid code without a duration keeps the admin's end (today's behaviour)", async () => {
    await save("PLAIN20", "percent", 20, ["plus"], undefined);
    await apply(L6, "PLAIN20", "plus");
    const used = await one<Row>(ADMIN, "select public.admin_super_add('l6@x.af', 'paid', now() + interval '30 days', null, null, 'plus') as r");
    expect(used).toMatchObject({ code: "PLAIN20", grant_unit: null });
    expect(used.until).toBeUndefined();
    expect(daysFromNow(await plusUntil(L6))).toBe(30);
  });
  it("HesabPay: a purchase with a code uses the code's duration instead of 30 days", async () => {
    await save("HP60", "percent", 10, ["plus"], "days", 60);
    const q = await apply(L7, "HP60", "plus");
    const order = "00000000-0000-4000-8000-0000000000ee";
    await db.exec(`insert into public.purchases (id, user_id, product, amount_afn, discount_redemption) values ('${order}', '${L7}', 'bplus30', ${q.final}, ${q.redemption})`);
    expect((await db.query<{ r: string }>(`select public.fulfill_purchase('${order}', 'tx-hp60', ${q.final}) as r`)).rows[0].r).toBe("fulfilled");
    expect(daysFromNow(await plusUntil(L7))).toBe(60);
  });
});

describe("databases without the purchases table (Barfi production)", () => {
  it("0026 runs (twice) where 0003 never ran, and a free code still redeems", async () => {
    const d = await freshDb(["0003_payments.sql"]); // every migration except 0003
    expect((await d.query("select to_regclass('public.purchases') as t")).rows[0]).toEqual({ t: null });
    await d.exec(readFileSync(new URL("0026_discount_code_durations.sql", DIR), "utf8"));
    expect((await d.query("select count(*)::int as n from pg_proc where proname = 'fulfill_purchase'")).rows[0]).toEqual({ n: 0 });
    await d.exec(`insert into auth.users (id, email) values ('${L1}', 'l1@x.af'), ('${ADMIN}', 'minanakwali@gmail.com');
      insert into public.admins (email) values ('minanakwali@gmail.com') on conflict do nothing;
      insert into public.discount_codes (code, kind, value, plans, grant_unit, grant_count) values ('P30', 'percent', 100, array['plus'], 'days', 30);`);
    const r = (await d.query<{ r: Row }>(`select public.discount_apply_for('${L1}', 'P30', 'plus') as r`)).rows[0].r;
    expect(r).toMatchObject({ ok: true, granted: true });
    expect(daysFromNow(Number(r.until))).toBe(30);
    await d.close();
  }, 60_000);
});

describe("rollback", () => {
  it("undoes 0026 (durations gone, codes stay) and 0025 + 0026 run again after it", async () => {
    await db.exec(readFileSync(new URL("../rollback/0026_discount_code_durations_rollback.sql", DIR), "utf8"));
    await db.exec(readFileSync(new URL("0025_barfi_plus_and_discount_codes.sql", DIR), "utf8"));
    const row = (await as<Row>(ADMIN, "select * from public.admin_discount_list() where code = 'PLUS30FREE'"))[0];
    expect(row).toMatchObject({ code: "PLUS30FREE", uses: 1 });
    expect("grant_unit" in row).toBe(false);
    expect(await plusUntil(L1)).toBeGreaterThan(Date.now()); // plans already switched on keep their end
    await db.exec(readFileSync(new URL("0026_discount_code_durations.sql", DIR), "utf8"));
    expect(await codeRow("PLUS30FREE")).toMatchObject({ grant_unit: null });
  });
});
