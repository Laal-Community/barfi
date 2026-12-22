// Server-trusted time as the server enforces it: supabase/migrations/0016_server_time.sql and 0017_saturday_week.sql on
// top of 0001/0002/0009, in a throwaway in-memory Postgres (PGlite) with a small stand-in for Supabase's auth schema
// and roles. now() here is the real time, so the dates below are worked out from the server's own "today" in Kabul.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { shiftDay, weekStart } from "../src/lib/week";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const mig = (p: string) => read(`./migrations/${p}`);
// pg_cron is not available here: drop the two schedule lines of 0009 (and the extension).
const noCron = (sql: string) => sql.replace(/^create extension if not exists pg_cron;$/m, "").replace(/^select cron\.schedule\(.*\);$/gm, "");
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

let db: PGlite;
let today = "";
let mondayBefore = "";
type Row = Record<string, unknown>;
const q = async <T = Row>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
/** Run as a signed-in learner (role authenticated), like a call through the Supabase API. */
async function as<T = Row>(user: string, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec(`select set_config('request.jwt.claims', '${JSON.stringify({ sub: user })}', false)`);
  await db.exec("set role authenticated");
  try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec("reset role"); }
}
const fails = async (p: Promise<unknown>, code: string) => {
  const e = await p.then(() => null, (err: { code?: string }) => err);
  expect(e?.code).toBe(code);
};

/** A modern save (the app sends its time zone in data.clock). */
const data = (over: Row = {}) => ({
  clock: { tz: "Asia/Kabul" }, xp: 100, streak: { count: 3, last: shiftDay(today, -1) }, freezes: 0, bestStreak: 3,
  today: { date: shiftDay(today, -1), xp: 10 }, history: { [shiftDay(today, -1)]: 10 }, gems: { earned: 50, spent: 0 },
  questsClaimed: 4, energy: { value: 10, at: Date.now() - 60_000 }, energyRefills: { bought: 0, used: 0 }, purchases: [],
  daily: { date: shiftDay(today, -1), quests: [], claimed: [] }, weekly: { start: weekStart(shiftDay(today, -1)), quests: [], claimed: [] },
  repairs: [], shieldsApplied: [], ...over,
});
const save = (user: string, d: Row) =>
  as(user, "insert into public.progress (user_id, data, updated_at) values ($1, $2, now()) on conflict (user_id) do update set data = excluded.data, updated_at = excluded.updated_at", [user, d]);
const saved = async (user: string) => (await q<{ data: Row; verified_days: string[] }>("select data, verified_days::text[] as verified_days from public.progress where user_id = $1", [user]))[0];
/** Reset a learner's row to a known accepted state (as the server, bypassing the guard). */
async function seed(user: string, d: Row) {
  await db.exec("alter table public.progress disable trigger progress_time_guard");
  await q("delete from public.progress where user_id = $1", [user]);
  await q("insert into public.progress (user_id, data) values ($1, $2)", [user, d]);
  await db.exec("alter table public.progress enable trigger progress_time_guard");
}
const clock = (user: string, session: string, mono: number, runs: unknown[] = [], tz = "Asia/Kabul") =>
  as<{ c: { now: number; anchor: string | null; today: string; runs: { id: string; ok: boolean; day?: string; seen?: boolean }[] } }>(
    user, "select public.progress_clock($1, $2, $3, $4) as c", [session, mono, tz, JSON.stringify(runs)]).then((r) => r[0].c);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  await db.exec(`insert into auth.users (id, email) values ('${U1}', 'a@example.com'), ('${U2}', 'b@example.com')`);
  await db.exec(mig("0001_progress.sql"));
  await db.exec(mig("0002_gamification.sql"));
  await db.exec(noCron(mig("0009_league_cohorts.sql")));
  // Rows from before the migrations, written the old way (Monday weeks).
  await db.exec(`insert into public.weekly_xp (user_id, week_start, xp) values ('${U2}', date_trunc('week', current_date)::date, 120)`);
  mondayBefore = (await q<{ w: string }>("select date_trunc('week', current_date)::date::text as w"))[0].w;
  await db.exec(mig("0016_server_time.sql"));
  await db.exec(mig("0016_server_time.sql")); // safe to run again
  await db.exec(mig("0017_saturday_week.sql"));
  await db.exec(mig("0017_saturday_week.sql"));
  today = (await q<{ d: string }>("select ((now() at time zone 'Asia/Kabul')::date)::text as d"))[0].d;
}, 60_000);

describe("0016: the server's clock", () => {
  it("server_now is the server's time in ms, for signed-out learners too", async () => {
    await db.exec("set role anon");
    const r = await q<{ t: string }>("select public.server_now()::text as t");
    await db.exec("reset role");
    expect(Math.abs(Number(r[0].t) - Date.now())).toBeLessThan(5_000);
  });

  it("the day is the Kabul day: Friday 23:59 is Friday, Saturday 00:00 is Saturday (and a new week)", async () => {
    const day = async (utc: string) => (await q<{ d: string }>("select public.barfi_today('Asia/Kabul', null, null, $1::timestamptz)::text as d", [utc]))[0].d;
    // Kabul is UTC+4:30: Fri 25 Dec 2026 23:59 Kabul = 19:29 UTC; Sat 26 Dec 00:00 Kabul = 19:30 UTC.
    expect(await day("2026-12-25T19:29:00Z")).toBe("2026-12-25");
    expect(await day("2026-12-25T19:30:00Z")).toBe("2026-12-26");
    const ws = async (d: string) => (await q<{ w: string }>("select public.barfi_week_start($1::date)::text as w", [d]))[0].w;
    expect(await ws("2026-12-25")).toBe("2026-12-19");
    expect(await ws("2026-12-26")).toBe("2026-12-26");
    for (const d of ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-24", "2026-12-25", "2026-12-26", "2027-01-01", "2024-02-29"]) expect(await ws(d)).toBe(weekStart(d));
  });

  it("for a day after moving east, the earlier of the old and new zone's day counts", async () => {
    // 20:00 UTC on 25 Dec: Kabul is already 26 Dec 00:30; Los Angeles is still the 25th.
    const r = await q<{ d: string }>("select public.barfi_today('Pacific/Kiritimati', 'America/Los_Angeles', $1::timestamptz, $2::timestamptz)::text as d", ["2026-12-25T19:00:00Z", "2026-12-25T20:00:00Z"]);
    expect(r[0].d).toBe("2026-12-25");
    const later = await q<{ d: string }>("select public.barfi_today('Pacific/Kiritimati', 'America/Los_Angeles', $1::timestamptz, $2::timestamptz)::text as d", ["2026-12-24T19:00:00Z", "2026-12-25T20:00:00Z"]);
    expect(later[0].d).toBe("2026-12-26"); // more than 24 h after the change: the new zone alone
    expect((await q<{ z: string | null }>("select public.barfi_valid_tz('Not/AZone') as z"))[0].z).toBeNull();
    expect((await q<{ z: string | null }>("select public.barfi_valid_tz('Asia/Kabul') as z"))[0].z).toBe("Asia/Kabul");
  });
});

describe("0016: saves can't use a changed clock", () => {
  it("an honest day: yesterday's streak grows today, unchanged, and today is verified", async () => {
    await seed(U1, data());
    const d = data({ streak: { count: 4, last: today }, bestStreak: 4, today: { date: today, xp: 20 }, history: { [shiftDay(today, -1)]: 10, [today]: 20 }, xp: 120 });
    await save(U1, d);
    const s = await saved(U1);
    expect(s.data.streak).toEqual({ count: 4, last: today });
    expect(s.data.xp).toBe(120);
    expect(s.data.clock).toBeUndefined();
    expect(s.verified_days).toContain(today);
  });

  it("a date after today grants nothing: streak, XP history, daily quests, gems and claims stay as they were", async () => {
    const tomorrow = shiftDay(today, 1);
    await seed(U1, data({ streak: { count: 4, last: today }, history: { [today]: 20 }, xp: 120, today: { date: today, xp: 20 } }));
    await save(U1, data({
      streak: { count: 5, last: tomorrow }, bestStreak: 5, history: { [today]: 20, [tomorrow]: 30 }, xp: 150, today: { date: tomorrow, xp: 30 },
      daily: { date: tomorrow, quests: ["d-x"], claimed: ["d-x"] }, gems: { earned: 80, spent: 0 }, questsClaimed: 5,
    }));
    const s = await saved(U1);
    expect(s.data.streak).toEqual({ count: 4, last: today });
    expect(s.data.history).toEqual({ [today]: 20 });
    expect(s.data.xp).toBe(120);
    expect((s.data.today as Row).date).toBe(today);
    expect((s.data.daily as Row).date).toBe(shiftDay(today, -1));
    expect((s.data.gems as Row).earned).toBe(50);
    expect(s.data.questsClaimed).toBe(4);
    expect(s.verified_days).not.toContain(tomorrow);
  });

  it("missed days can't be filled in by moving the clock back: only verified days count", async () => {
    await seed(U1, data({ streak: { count: 5, last: shiftDay(today, -3) }, freezes: 0, bestStreak: 5 }));
    await save(U1, data({ streak: { count: 8, last: today }, freezes: 0, bestStreak: 8, history: { [shiftDay(today, -2)]: 10, [shiftDay(today, -1)]: 10, [today]: 10 } }));
    const s = await saved(U1);
    expect(s.data.streak).toEqual({ count: 1, last: today });
    expect(s.data.bestStreak).toBe(5);
  });

  it("shields still cover missed days exactly as in the app", async () => {
    await seed(U1, data({ streak: { count: 5, last: shiftDay(today, -3) }, freezes: 2 }));
    await save(U1, data({ streak: { count: 6, last: today }, freezes: 0, shieldDays: [shiftDay(today, -2), shiftDay(today, -1)] }));
    expect((await saved(U1)).data.streak).toEqual({ count: 6, last: today });
  });

  it("a streak repair (no lesson since) is accepted", async () => {
    const key = shiftDay(today, -5);
    await seed(U1, data({ streak: { count: 10, last: key }, freezes: 0 }));
    await save(U1, data({ streak: { count: 10, last: shiftDay(today, -1) }, repairs: [{ key, count: 10, day: today }] }));
    expect((await saved(U1)).data.streak).toEqual({ count: 10, last: shiftDay(today, -1) });
  });

  it("energy can't come back faster than the server's clock allows; a refill still fills it", async () => {
    const now = Date.now();
    await seed(U1, data({ energy: { value: 0, at: now } }));
    await save(U1, data({ energy: { value: 30, at: now + 6 * 3600_000 } }));
    const e = (await saved(U1)).data.energy as { value: number; at: number };
    expect(e.value).toBeLessThanOrEqual(5);
    expect(e.at).toBeLessThanOrEqual(Date.now());
    await save(U1, data({ energy: { value: 30, at: Date.now() }, energyRefills: { bought: 1, used: 1 } }));
    expect(((await saved(U1)).data.energy as { value: number }).value).toBe(30);
    // Real waiting: 2 hours after an empty bar, 10 points are back.
    await seed(U1, data({ energy: { value: 0, at: now - 2 * 3600_000 } }));
    await save(U1, data({ energy: { value: 10, at: now - 2 * 3600_000 } }));
    expect(((await saved(U1)).data.energy as { value: number }).value).toBe(10);
  });

  it("an older app (no clock in the save) keeps the old rules, but nothing after today counts", async () => {
    const legacy = (over: Row) => { const d = data(over); delete (d as Row).clock; return d; };
    await seed(U1, data({ streak: { count: 5, last: shiftDay(today, -3) } }));
    await save(U1, legacy({ streak: { count: 7, last: shiftDay(today, -1) } }));
    expect((await saved(U1)).data.streak).toEqual({ count: 7, last: shiftDay(today, -1) });
    await save(U1, legacy({ streak: { count: 9, last: shiftDay(today, 1) } }));
    expect(((await saved(U1)).data.streak as Row).last).not.toBe(shiftDay(today, 1));
  });

  it("the app can't write the server's columns", async () => {
    await fails(as(U1, "update public.progress set verified_days = array[current_date + 5] where user_id = $1", [U1]), "42501");
    await fails(as(U1, "update public.progress set clock_anchors = '[]' where user_id = $1", [U1]), "42501");
    // Another learner's row is out of reach (RLS): nothing changes.
    await as(U2, "update public.progress set data = '{}' where user_id = $1", [U1]);
    expect((await saved(U1)).data.streak).toBeTruthy();
  });
});

describe("0016: offline runs, checked on reconnect", () => {
  it("runs in this session are placed by the counter alone; a double sync counts nothing twice", async () => {
    await seed(U1, data({ streak: { count: 3, last: shiftDay(today, -2) }, freezes: 0 }));
    const mono = 5 * 86_400_000;
    const runs = [
      { id: "r-yesterday", mono: { s: "boot-7", m: mono - 86_400_000, a: null } },
      { id: "r-now", mono: { s: "boot-7", m: mono - 1_000, a: null } },
      { id: "r-other-boot", mono: { s: "boot-6", m: 10, a: null } },
    ];
    const c1 = await clock(U1, "boot-7", mono, runs);
    expect(Math.abs(c1.now - Date.now())).toBeLessThan(5_000);
    expect(c1.anchor).toMatch(/[0-9a-f-]{36}/);
    const byId = Object.fromEntries(c1.runs.map((r) => [r.id, r]));
    expect(byId["r-yesterday"]).toMatchObject({ ok: true });
    expect(byId["r-now"]).toMatchObject({ ok: true, day: today });
    expect(byId["r-other-boot"]).toMatchObject({ ok: false });
    const c2 = await clock(U1, "boot-7", mono + 500, runs);
    expect(c2.runs.every((r) => r.seen)).toBe(true);
    const s = await saved(U1);
    expect(new Set(s.verified_days).size).toBe(s.verified_days.length);
    // The yesterday run (in Kabul) verified yesterday: the streak may now grow through it.
    const yday = byId["r-yesterday"].day!;
    expect([shiftDay(today, -1), today]).toContain(yday);
  });

  it("a run after an anchor of its own session is placed from the server's anchor, even after a reboot", async () => {
    await seed(U2, data({ streak: { count: 1, last: shiftDay(today, -1) } }));
    const a = await clock(U2, "boot-1", 1_000);
    expect(a.anchor).toBeTruthy();
    // Later, a new boot: a run done on boot-1's counter right at the anchor is still placed by the anchor.
    const c = await clock(U2, "boot-2", 50, [{ id: "late", mono: { s: "boot-1", m: 1_000, a: a.anchor } }]);
    expect(c.runs[0]).toMatchObject({ ok: true, day: today });
    // A made-up anchor id places nothing.
    const bad = await clock(U2, "boot-2", 60, [{ id: "fake", mono: { s: "boot-1", m: 11_000, a: "nope" } }]);
    expect(bad.runs[0].ok).toBe(false);
  });

  it("a run claimed in the future (counter ahead of now) is not verified", async () => {
    const c = await clock(U2, "boot-3", 100, [{ id: "ahead", mono: { s: "boot-3", m: 100 + 3_600_000, a: null } }]);
    expect(c.runs[0].ok).toBe(false);
  });

  it("then the save: verified offline days grow the streak, unverified ones don't", async () => {
    await seed(U1, data({ streak: { count: 3, last: shiftDay(today, -2) }, freezes: 0 }));
    const mono = 9_000_000_000;
    const ydayRun = { id: "y1", mono: { s: "boot-9", m: mono - 86_400_000, a: null } };
    const c = await clock(U1, "boot-9", mono, [ydayRun]);
    const yday = c.runs[0].day!;
    await save(U1, data({ streak: { count: 5, last: today }, history: { [yday]: 10, [today]: 10 } }));
    const s = await saved(U1);
    expect(s.data.streak).toEqual(yday === shiftDay(today, -1) ? { count: 5, last: today } : { count: 4, last: today });
  });

  it("needs a signed-in learner", async () => {
    await fails(as("", "select public.progress_clock('s', 1, null, '[]')"), "42501");
  });
});

describe("0017: the league week starts on Saturday (additive)", () => {
  it("left existing Monday weeks exactly as they were", async () => {
    const r = await q<{ w: string; xp: number }>(`select week_start::text as w, xp from public.weekly_xp where user_id = '${U2}'`);
    expect(r).toEqual([{ w: mondayBefore, xp: 120 }]);
  });

  it("an older app's Monday goes to the current Saturday week; other weekdays can't be stored", async () => {
    const thisSat = (await q<{ w: string }>("select public.barfi_week_start((now() at time zone 'Asia/Kabul')::date)::text as w"))[0].w;
    const monday = (await q<{ w: string }>("select date_trunc('week', (now() at time zone 'Asia/Kabul'))::date::text as w"))[0].w;
    await as(U1, "insert into public.weekly_xp (user_id, week_start, xp) values ($1, $2, 40) on conflict (user_id, week_start) do update set xp = excluded.xp", [U1, monday]);
    const rows = await q<{ w: string; xp: number }>(`select week_start::text as w, xp from public.weekly_xp where user_id = '${U1}'`);
    expect(rows).toEqual([{ w: thisSat, xp: 40 }]);
    await db.exec("alter table public.weekly_xp disable trigger weekly_xp_guard");
    await fails(q("update public.weekly_xp set week_start = week_start + 1"), "23514");
    await db.exec("alter table public.weekly_xp enable trigger weekly_xp_guard");
  });

  it("the new app writes the Saturday itself, and the league functions accept either", async () => {
    const thisSat = (await q<{ w: string }>("select public.barfi_week_start((now() at time zone 'Asia/Kabul')::date)::text as w"))[0].w;
    await as(U1, "insert into public.weekly_xp (user_id, week_start, xp) values ($1, $2, 60) on conflict (user_id, week_start) do update set xp = excluded.xp", [U1, thisSat]);
    expect((await q<{ xp: number }>(`select xp from public.weekly_xp where user_id = '${U1}'`))[0].xp).toBe(60);
    const mine = await as<{ user_id: string }>(U1, "select * from public.league_my_cohort($1::date)", [shiftDay(thisSat, 2)]);
    expect(mine.map((m) => m.user_id)).toContain(U1);
    const week = (await q<{ w: string }>(`select week_start::text as w from public.league_cohort_members where user_id = '${U1}'`))[0].w;
    expect(week).toBe(thisSat);
  });

  it("last week's result carries over: a week from before the switch is read under its Monday", async () => {
    // U2's Monday week (from before the migration): place U2 in a group for it, as the old app did.
    await q("select public.league_place($1, $2::date)", [U2, mondayBefore]);
    const sat = shiftDay(mondayBefore, -2);
    const r = await as<{ league: string; xp: number }>(U2, "select * from public.league_my_result($1::date)", [sat]);
    expect(r).toHaveLength(1);
    expect(r[0].xp).toBe(120);
  });
});

describe("rollbacks", () => {
  it("both undo without deleting anything, and the migrations apply again", async () => {
    const before = (await q<{ n: number }>("select count(*)::int as n from public.weekly_xp"))[0].n;
    await db.exec(read("./rollback/0017_saturday_week_rollback.sql"));
    await db.exec(read("./rollback/0016_server_time_rollback.sql"));
    expect((await q<{ n: number }>("select count(*)::int as n from public.weekly_xp"))[0].n).toBe(before);
    const cols = await q("select column_name from information_schema.columns where table_name = 'progress' and column_name = 'verified_days'");
    expect(cols).toHaveLength(0);
    expect((await q("select data from public.progress")).length).toBeGreaterThan(0);
    await db.exec(mig("0016_server_time.sql"));
    await db.exec(mig("0017_saturday_week.sql"));
  });
});

describe("0016/0017 are additive", () => {
  it("never drop or delete anything but their own trigger (to recreate it) and the week checks (to widen them)", () => {
    for (const f of ["0016_server_time.sql", "0017_saturday_week.sql"]) {
      const code = mig(f).split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").toLowerCase();
      expect(code).not.toMatch(/\b(delete\s+from|truncate|drop\s+(table|column|schema|function|policy|index))\b/);
      expect(code).not.toMatch(/alter\s+table[^;]*drop\s+column/);
      for (const m of code.matchAll(/drop\s+(trigger|constraint)\s+if\s+exists\s+(\w+)/g))
        expect(["progress_time_guard", "weekly_xp_week_start_check", "league_cohorts_week_start_check"]).toContain(m[2]);
    }
  });
});
