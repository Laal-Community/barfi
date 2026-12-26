// public.save_progress (supabase/migrations/0018_save_progress.sql): the same save as the app's older upsert, under the
// same rules (row level security, 0016's column grants and clock guard), answering only with what the server kept
// differently. A throwaway in-memory Postgres (PGlite) with a small stand-in for Supabase's auth schema and roles.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { shiftDay, weekStart } from "../src/lib/week";
import { canonical } from "../src/lib/serverTime";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const mig = (p: string) => read(`./migrations/${p}`);
const STUBS = `
  do $$ begin create role anon; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
  create schema if not exists auth;
  create table if not exists auth.users (id uuid primary key, email text);
  create or replace function auth.uid() returns uuid language sql stable as
    $$ select nullif(coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb->>'sub', '')::uuid $$;
  grant usage on schema auth to authenticated, anon;
  grant usage on schema public to authenticated, anon;
`;
const U1 = "00000000-0000-4000-8000-000000000001";
const U2 = "00000000-0000-4000-8000-000000000002";
type Row = Record<string, unknown>;

async function fresh(withClock: boolean) {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(`insert into auth.users (id, email) values ('${U1}', 'a@example.com'), ('${U2}', 'b@example.com')`);
  await db.exec(mig("0001_progress.sql"));
  await db.exec(mig("0002_gamification.sql"));
  if (withClock) await db.exec(mig("0016_server_time.sql"));
  await db.exec(mig("0018_save_progress.sql"));
  await db.exec(mig("0018_save_progress.sql")); // safe to run again
  const today = (await db.query<{ d: string }>("select ((now() at time zone 'Asia/Kabul')::date)::text as d")).rows[0].d;
  return { db, today };
}
function helpers(db: PGlite) {
  const q = async <T = Row>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
  async function as<T = Row>(user: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
    await db.exec(`select set_config('request.jwt.claims', '${JSON.stringify(user ? { sub: user } : {})}', false)`);
    await db.exec(user ? "set role authenticated" : "set role anon");
    try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec("reset role"); }
  }
  const rpc = async (user: string | null, d: Row) => (await as<{ r: Row }>(user, "select public.save_progress($1::jsonb, now()) as r", [JSON.stringify(d)]))[0].r;
  const upsert = (user: string, d: Row) =>
    as(user, "insert into public.progress (user_id, data, updated_at) values ($1, $2, now()) on conflict (user_id) do update set data = excluded.data, updated_at = excluded.updated_at returning data", [user, d]);
  const saved = async (user: string) => (await q<{ data: Row }>("select data from public.progress where user_id = $1", [user]))[0]?.data;
  async function seed(user: string, d: Row, guard: boolean) {
    if (guard) await db.exec("alter table public.progress disable trigger progress_time_guard");
    await q("delete from public.progress where user_id = $1", [user]);
    await q("insert into public.progress (user_id, data) values ($1, $2)", [user, d]);
    if (guard) await db.exec("alter table public.progress enable trigger progress_time_guard");
  }
  return { q, as, rpc, upsert, saved, seed };
}
const fails = async (p: Promise<unknown>, code: string) => {
  const e = await p.then(() => null, (err: { code?: string }) => err);
  expect(e?.code).toBe(code);
};
const data = (today: string, over: Row = {}) => ({
  clock: { tz: "Asia/Kabul" }, xp: 100, streak: { count: 3, last: shiftDay(today, -1) }, freezes: 0, bestStreak: 3,
  today: { date: shiftDay(today, -1), xp: 10 }, history: { [shiftDay(today, -1)]: 10 }, gems: { earned: 50, spent: 0 },
  questsClaimed: 4, energy: { value: 10, at: Date.now() - 60_000 }, energyRefills: { bought: 0, used: 0 }, purchases: [],
  daily: { date: shiftDay(today, -1), quests: [], claimed: [] }, weekly: { start: weekStart(shiftDay(today, -1)), quests: [], claimed: [] },
  repairs: [], shieldsApplied: [], ...over,
});

describe("0018 with the server's clock (0016)", () => {
  let h: ReturnType<typeof helpers>, today = "";
  beforeAll(async () => { const f = await fresh(true); h = helpers(f.db); today = f.today; }, 60_000);

  it("the first save creates the learner's own row; an honest save answers {}", async () => {
    const d = data(today);
    expect(await h.rpc(U1, d)).toEqual({});
    const { clock: _c, ...stored } = d;
    expect(await h.saved(U1)).toEqual(stored);
    const d2 = data(today, { streak: { count: 4, last: today }, bestStreak: 4, xp: 120, history: { [shiftDay(today, -1)]: 10, [today]: 20 }, today: { date: today, xp: 20 } });
    expect(await h.rpc(U1, d2)).toEqual({});
    expect((await h.saved(U1)).xp).toBe(120);
  });

  it("a save the clock guard changes answers with just the changed keys, the same values the upsert stores", async () => {
    const tomorrow = shiftDay(today, 1);
    const base = data(today, { streak: { count: 4, last: today }, history: { [today]: 20 }, xp: 120, today: { date: today, xp: 20 } });
    const cheat = data(today, { streak: { count: 5, last: tomorrow }, bestStreak: 5, history: { [today]: 20, [tomorrow]: 30 }, xp: 150, today: { date: tomorrow, xp: 30 } });
    await h.seed(U1, base, true);
    const diff = await h.rpc(U1, cheat);
    const viaRpc = await h.saved(U1);
    await h.seed(U1, base, true);
    const viaUpsert = (await h.upsert(U1, cheat))[0].data as Row;
    expect(viaRpc).toEqual(viaUpsert);
    expect(Object.keys(diff).sort()).toEqual(Object.keys(viaRpc).filter((k) => canonical((cheat as Row)[k]) !== canonical(viaRpc[k])).sort());
    expect(diff.streak).toEqual({ count: 4, last: today });
    expect(diff.xp).toBe(120);
    expect(diff).not.toHaveProperty("clock");
    expect(diff).not.toHaveProperty("purchases"); // unchanged keys are not sent back
    // Rebuilt on the device: sent + diff = what the server stored.
    const { clock: _c, ...sent } = cheat;
    expect({ ...sent, ...diff }).toEqual(viaRpc);
  });

  it("only the caller's own row, only signed in; the server's columns stay out of reach", async () => {
    await h.seed(U2, data(today, { xp: 7 }), true);
    await h.rpc(U1, data(today, { xp: 1 }));
    expect((await h.saved(U2)).xp).toBe(7);
    await fails(h.rpc(null, data(today)), "42501"); // anon may not even call it
    await fails(h.as(U1, "select public.save_progress(null, now())"), "22023");
    await fails(h.as(U1, "select public.save_progress('[1]'::jsonb, now())"), "22023");
    // Signed in as nobody (authenticated role without a user): refused.
    await h.q(`select set_config('request.jwt.claims', '{}', false)`);
    await fails((async () => { await h.q("set role authenticated"); try { await h.q("select public.save_progress('{}'::jsonb, now())"); } finally { await h.q("reset role"); } })(), "42501");
    const cols = await h.q<{ c: number }>("select cardinality(verified_days) as c from public.progress where user_id = $1", [U1]);
    expect(cols).toHaveLength(1);
  });
});

describe("0018 without 0016 (works on its own)", () => {
  it("saves exactly as the older upsert did and answers {}", async () => {
    const { db, today } = await fresh(false);
    const h = helpers(db);
    const d = data(today);
    expect(await h.rpc(U1, d)).toEqual({});
    expect((await h.saved(U1)).xp).toBe(100);
    // Without 0016 nothing strips "clock" (the older upsert stored it too); it is never reported back.
    expect(await h.saved(U1)).toEqual(d);
  }, 60_000);
});

describe("0018 rollback and shape", () => {
  it("the rollback removes only the function and the migration applies again", async () => {
    const { db, today } = await fresh(true);
    const h = helpers(db);
    await h.rpc(U1, data(today));
    await db.exec(read("./rollback/0018_save_progress_rollback.sql"));
    expect(await h.q("select 1 from pg_proc where proname = 'save_progress'")).toHaveLength(0);
    expect((await h.saved(U1)).xp).toBe(100);
    await db.exec(mig("0018_save_progress.sql"));
    expect(await h.rpc(U1, data(today, { xp: 101 }))).toEqual({});
  }, 60_000);

  it("is additive and runs as the caller", () => {
    const code = mig("0018_save_progress.sql").split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").toLowerCase();
    expect(code).not.toMatch(/\b(delete\s+from|truncate|drop\s+)/);
    expect(code).toMatch(/security invoker/);
    expect(code).not.toMatch(/security definer/);
  });
});
