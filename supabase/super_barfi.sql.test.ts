// Barfi Super as one status (supabase/migrations/0020_super_barfi.sql) in an in-memory Postgres (PGlite): an admin
// adds a learner by email (gift or paid, optional end), barfi_super_until / my_super / tutor_quota all see it at once,
// expiry is honoured, Super bought in the app counts too, usage holds counters only, and only admins manage the list.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PLAN_LIMITS } from "../api/_lib/tutor/plans";

const read = (p: string) => readFileSync(new URL(`./migrations/${p}`, import.meta.url), "utf8");
const noCron = (sql: string) => sql.replace(/^create extension if not exists pg_cron;$/m, "").replace(/^select cron\.schedule\(.*\);$/gm, "");
const STUBS = `
  do $$ begin create role anon; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
  do $$ begin create role service_role; exception when duplicate_object then null; end $$;
  create schema if not exists auth;
  create table auth.users (id uuid primary key, email text, created_at timestamptz not null default now());
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;
  grant usage on schema auth to authenticated, anon, service_role;
  grant usage on schema public to authenticated, anon, service_role;
  create table public.entitlements (user_id uuid primary key, paid_gems int not null default 0, plus_until timestamptz, updated_at timestamptz not null default now());
  create table public.purchases (id uuid primary key, user_id uuid, product text, status text, paid_at timestamptz);
`;
const ADMIN = "00000000-0000-4000-8000-00000000000a", F = "00000000-0000-4000-8000-00000000000f";
const S = "00000000-0000-4000-8000-000000000005", P = "00000000-0000-4000-8000-000000000006";
let db: PGlite;
type Row = Record<string, unknown>;

async function as<T = Row>(user: { sub: string; email: string } | null, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec(`select set_config('request.jwt.claims', '${user ? JSON.stringify(user) : ""}', false)`);
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec("reset role"); }
}
const admin = { sub: ADMIN, email: "minanakwali@gmail.com" };
const free = { sub: F, email: "free@example.com" };
const sup = { sub: S, email: "super@example.com" };
const bought = { sub: P, email: "bought@example.com" };
const quota = async (u: typeof free, kind: string, take = false) => (await as<{ r: Row }>(u, "select public.tutor_quota($1, $2) as r", [kind, take]))[0].r;
const fails = async (p: Promise<unknown>, code: string) => { const e = await p.then(() => null, (err: { code?: string }) => err); expect(e?.code).toBe(code); };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  await db.exec(read("0005_admin.sql"));
  await db.exec(noCron(read("0020_super_barfi.sql")));
  await db.exec(`insert into auth.users (id, email) values ('${ADMIN}', 'minanakwali@gmail.com'), ('${F}', 'free@example.com'), ('${S}', 'Super@Example.com'), ('${P}', 'bought@example.com');
    insert into public.entitlements (user_id, plus_until) values ('${P}', now() + interval '10 days');`);
});

describe("Barfi Super: one status", () => {
  it("free learners get the free limits", async () => {
    const c = await quota(free, "call");
    expect(c).toMatchObject({ ok: true, plan: "free", limit: PLAN_LIMITS.free.callsPerDay, call_seconds: PLAN_LIMITS.free.callSeconds });
    expect(await quota(free, "chat")).toMatchObject({ plan: "free", limit: PLAN_LIMITS.free.chatPerWindow });
    expect((await as<{ r: Row }>(free, "select public.my_super() as r"))[0].r).toMatchObject({ active: false });
  });

  it("an admin-added learner is Super immediately: Super tutor limits AND unlimited energy (my_super active)", async () => {
    await as(admin, "select public.admin_super_add('super@example.com', 'gift', null, null, 'friend')");
    expect(await quota(sup, "call")).toMatchObject({ plan: "super", limit: PLAN_LIMITS.super.callsPerDay, call_seconds: PLAN_LIMITS.super.callSeconds });
    expect(await quota(sup, "chat")).toMatchObject({ plan: "super", limit: PLAN_LIMITS.super.chatPerWindow });
    const me = (await as<{ r: { active: boolean; until: number } }>(sup, "select public.my_super() as r"))[0].r;
    expect(me.active).toBe(true);
    expect(Number(me.until)).toBe(253402300799000); // no end date
  });

  it("expiry is honoured: an expired grant is free again", async () => {
    await as(admin, "select public.admin_super_add('super@example.com', 'paid', now() + interval '3 days', 50, null)");
    expect(await quota(sup, "chat")).toMatchObject({ plan: "super" });
    await as(admin, "select public.admin_super_expire('super@example.com')");
    expect(await quota(sup, "chat")).toMatchObject({ plan: "free" });
    expect((await as<{ r: Row }>(sup, "select public.my_super() as r"))[0].r).toMatchObject({ active: false });
    await as(admin, "select public.admin_super_add('super@example.com', 'gift')");
    expect(await quota(sup, "chat")).toMatchObject({ plan: "super" });
  });

  it("Super bought in the app counts as Super too (listed read-only as paid)", async () => {
    expect(await quota(bought, "call")).toMatchObject({ plan: "super" });
    const rows = await as<{ email: string; source: string; kind: string }>(admin, "select email, source, kind from public.admin_super_list()");
    expect(rows).toEqual(expect.arrayContaining([{ email: "bought@example.com", source: "app", kind: "paid" }, { email: "super@example.com", source: "admin", kind: "gift" }]));
  });
});

describe("tutor limits", () => {
  it("free: one call a day, then refused; nothing but counters is stored", async () => {
    expect(await quota(free, "call", true)).toMatchObject({ ok: true, remaining: 0 });
    expect(await quota(free, "call", true)).toMatchObject({ ok: false, remaining: 0 });
    const cols = (await db.query<{ column_name: string }>("select column_name from information_schema.columns where table_name = 'tutor_usage' order by 1")).rows.map((r) => r.column_name);
    expect(cols).toEqual(["at", "id", "kind", "user_id"]);
    expect((await db.query<{ n: number }>(`select count(*)::int as n from public.tutor_usage where user_id = '${F}'`)).rows[0].n).toBe(1);
  });

  it("free: five messages a day; Super: thirty per rolling 12 hours", async () => {
    for (let i = 0; i < 5; i++) expect(await quota(free, "chat", true)).toMatchObject({ ok: true });
    expect(await quota(free, "chat", true)).toMatchObject({ ok: false });
    for (let i = 0; i < 30; i++) expect(await quota(sup, "chat", true)).toMatchObject({ ok: true });
    const r = await quota(sup, "chat", true);
    expect(r).toMatchObject({ ok: false, plan: "super" });
    expect(Number(r.reset_at)).toBeGreaterThan(Date.now() + 11 * 3600_000); // the oldest of the 30 + 12 h
    // a message 13 hours old has left the window
    await db.exec(`update public.tutor_usage set at = now() - interval '13 hours' where id = (select min(id) from public.tutor_usage where user_id = '${S}' and kind = 'chat')`);
    expect(await quota(sup, "chat", true)).toMatchObject({ ok: true });
  });

  it("Super: two calls a day", async () => {
    expect(await quota(sup, "call", true)).toMatchObject({ ok: true });
    expect(await quota(sup, "call", true)).toMatchObject({ ok: true });
    expect(await quota(sup, "call", true)).toMatchObject({ ok: false });
  });

  it("needs a signed-in learner; usage is not readable by learners", async () => {
    await fails(as(null, "select public.tutor_quota('chat', true)"), "42501");
    await fails(as(free, "select * from public.tutor_usage"), "42501");
    await fails(as(free, "select * from public.super_members"), "42501");
    await fails(as(free, "select public.barfi_super_until($1)", [F]), "42501");
  });
});

describe("admin Super list", () => {
  it("only admins manage it; kind gift/paid is required", async () => {
    await fails(as(free, "select public.admin_super_add('x@example.com', 'gift')"), "42501");
    await fails(as(free, "select * from public.admin_super_list()"), "42501");
    await fails(as(admin, "select public.admin_super_add('x@example.com', null)"), "22023");
    await fails(as(admin, "select public.admin_super_add('not-an-email', 'gift')"), "22023");
    await as(admin, "select public.admin_super_add('Later@Example.com', 'paid', null, 50, 'sent credit')");
    const r = (await as<Row>(admin, "select * from public.admin_super_list() where email = 'later@example.com'"))[0];
    expect(r).toMatchObject({ kind: "paid", note: "sent credit", has_account: false, added_by: "minanakwali@gmail.com" });
    await as(admin, "select public.admin_super_remove('later@example.com')");
    expect(await as(admin, "select * from public.admin_super_list() where email = 'later@example.com'")).toHaveLength(0);
  });
});
