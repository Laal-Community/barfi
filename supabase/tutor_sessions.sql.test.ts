// The voice tutor's tables and functions (supabase/migrations/0019_tutor_sessions.sql) in a throwaway in-memory
// Postgres (PGlite) with a small stand-in for Supabase's auth schema and roles: sessions are opened only by the
// server with the database's clock, one live session per learner, learners read/delete only their own rows, the
// review is stored once, the transcript only when sent, words are counted, retention erases old transcripts.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const noCron = (sql: string) => sql.replace(/^create extension if not exists pg_cron;$/m, "").replace(/^select cron\.schedule\(.*\);$/gm, "");
const STUBS = `
  do $$ begin create role anon; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
  do $$ begin create role service_role; exception when duplicate_object then null; end $$;
  create schema if not exists auth;
  create table if not exists auth.users (id uuid primary key, email text);
  create or replace function auth.uid() returns uuid language sql stable as
    $$ select nullif(coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb->>'sub', '')::uuid $$;
  grant usage on schema auth to authenticated, anon, service_role;
  grant usage on schema public to authenticated, anon, service_role;
`;
const U1 = "00000000-0000-4000-8000-000000000001";
const U2 = "00000000-0000-4000-8000-000000000002";
const S = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

let db: PGlite;
type Row = Record<string, unknown>;
const q = async <T = Row>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
async function as<T = Row>(role: "authenticated" | "anon" | "service_role", user: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec(`select set_config('request.jwt.claims', '${user ? JSON.stringify({ sub: user }) : ""}', false)`);
  await db.exec(`set role ${role}`);
  try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec("reset role"); }
}
const fails = async (p: Promise<unknown>, code: string) => {
  const e = await p.then(() => null, (err: { code?: string }) => err);
  expect(e?.code).toBe(code);
};
const open = (user: string, sid: string, level = "beginner", replace = false) =>
  as<{ r: Row }>("service_role", null, "select public.tutor_open($1, $2, $3, $4) as r", [user, sid, level, replace]).then((x) => x[0].r);
const finish = (user: string, sid: string, status: string, review: unknown, turns = 5, transcript: unknown = null) =>
  as<{ r: string }>("authenticated", user, "select public.tutor_finish($1, $2, $3, $4, $5) as r", [sid, status, JSON.stringify(review), turns, transcript === null ? null : JSON.stringify(transcript)]).then((x) => x[0].r);
const review = { summary: "خوب بود", wentWell: ["x"], corrections: [], vocab: [{ word: "Bazaar", meaning: "بازار", example: "I went to the bazaar." }, { word: "fresh", meaning: "تازه" }], pronunciation: [], nextPractice: "y", score: 72.4, suggestedLevel: "beginner" };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  await db.exec(`insert into auth.users (id, email) values ('${U1}', 'a@example.com'), ('${U2}', 'b@example.com')`);
  await db.exec(noCron(read("./migrations/0019_tutor_sessions.sql")));
  await db.exec(noCron(read("./migrations/0019_tutor_sessions.sql"))); // safe to run again
}, 60_000);

describe("tutor_open (server only)", () => {
  it("opens a five-minute session stamped with the database clock", async () => {
    const r = await open(U1, S(1));
    expect(r.ok).toBe(true);
    expect(Number(r.ends_at) - Number(r.started_at)).toBe(300_000);
    expect(Math.abs(Number(r.started_at) - Date.now())).toBeLessThan(60_000);
    const [row] = await q("select status, level from public.tutor_sessions where id = $1", [S(1)]);
    expect(row).toMatchObject({ status: "active", level: "beginner" });
  });
  it("refuses a second live session, and replaces it only when asked", async () => {
    const r = await open(U1, S(2));
    expect(r).toMatchObject({ ok: false, conflict: true, id: S(1) });
    const r2 = await open(U1, S(2), "intermediate", true);
    expect(r2.ok).toBe(true);
    const rows = await q<{ id: string; status: string }>("select id, status from public.tutor_sessions where user_id = $1 order by started_at, id", [U1]);
    expect(rows.find((x) => x.id === S(1))?.status).toBe("interrupted");
    expect(rows.find((x) => x.id === S(2))?.status).toBe("active");
  });
  it("closes a stale active row as interrupted before opening", async () => {
    await q("update public.tutor_sessions set started_at = now() - interval '20 minutes', ends_at = now() - interval '15 minutes' where id = $1", [S(2)]);
    expect((await open(U1, S(3))).ok).toBe(true);
    expect((await q("select status from public.tutor_sessions where id = $1", [S(2)]))[0].status).toBe("interrupted");
  });
  it("cannot be called by learners or guests", async () => {
    await fails(as("authenticated", U2, "select public.tutor_open($1, $2, 'beginner', false)", [U2, S(9)]), "42501");
    await fails(as("anon", null, "select public.tutor_open($1, $2, 'beginner', false)", [U2, S(9)]), "42501");
  });
  it("rejects a bad level", async () => {
    await fails(open(U2, S(8), "expert"), "22023");
  });
});

describe("tables (RLS)", () => {
  it("learners read only their own sessions and cannot write them directly", async () => {
    await open(U2, S(20));
    const mine = await as<{ id: string }>("authenticated", U2, "select id from public.tutor_sessions");
    expect(mine.map((r) => r.id)).toEqual([S(20)]);
    await fails(as("authenticated", U2, "insert into public.tutor_sessions (id, user_id, ends_at, level) values ($1, $2, now() + interval '1 hour', 'beginner')", [S(21), U2]), "42501");
    await fails(as("authenticated", U2, "update public.tutor_sessions set ends_at = ends_at + interval '1 hour'"), "42501");
    expect(await as("anon", null, "select id from public.tutor_sessions").catch((e: { code?: string }) => e.code)).toBe("42501");
  });
});

describe("tutor_finish (learner)", () => {
  it("only finishes the caller's own session", async () => {
    expect(await finish(U2, S(3), "completed", review)).toBe("not_found");
  });
  it("records an early end as ended_early even if the app says completed, with the server's end time", async () => {
    expect(await finish(U1, S(3), "completed", review, 7)).toBe("saved");
    const [row] = await q<Row>("select status, turns, score, transcript, ended_at <= ends_at as in_time, summary->>'summary' as s from public.tutor_sessions where id = $1", [S(3)]);
    expect(row).toMatchObject({ status: "ended_early", turns: 7, score: 72, transcript: null, in_time: true, s: "خوب بود" });
  });
  it("is idempotent: a retry changes nothing", async () => {
    expect(await finish(U1, S(3), "interrupted", { ...review, score: 1 })).toBe("duplicate");
    expect((await q("select score from public.tutor_sessions where id = $1", [S(3)]))[0].score).toBe(72);
  });
  it("accepts completed after the deadline and never stores a transcript, even when sent (owner rule: no call text)", async () => {
    await q("update public.tutor_sessions set started_at = now() - interval '6 minutes', ends_at = now() - interval '1 minute' where id = $1", [S(20)]);
    const transcript = [{ role: "barfi", text: "Hello!" }, { role: "learner", text: "Hi" }];
    expect(await finish(U2, S(20), "completed", review, 2, transcript)).toBe("saved");
    const [row] = await q<Row>("select status, transcript from public.tutor_sessions where id = $1", [S(20)]);
    expect(row.status).toBe("completed");
    expect(row.transcript).toBeNull();
  });
  it("adds review words to the learner's word list (lowercased, counted)", async () => {
    const words = await as<{ word: string; times_seen: number }>("authenticated", U1, "select word, times_seen from public.tutor_vocab order by word");
    expect(words).toEqual([{ word: "bazaar", times_seen: 1 }, { word: "fresh", times_seen: 1 }]);
    const other = await as("authenticated", U1, "select * from public.tutor_vocab where user_id = $1", [U2]);
    expect(other).toEqual([]);
    await open(U1, S(4));
    await finish(U1, S(4), "ended_early", { ...review, vocab: [{ word: "bazaar", meaning: "" }] });
    expect((await q("select times_seen from public.tutor_vocab where user_id = $1 and word = 'bazaar'", [U1]))[0].times_seen).toBe(2);
  });
  it("refuses guests, bad statuses and oversized or malformed data", async () => {
    await fails(as("anon", null, "select public.tutor_finish($1, 'completed', '{}'::jsonb)", [S(4)]), "42501");
    await open(U2, S(30));
    await fails(finish(U2, S(30), "active", review), "22023");
    await fails(finish(U2, S(30), "completed", ["not", "an", "object"]), "22023");
    await fails(finish(U2, S(30), "completed", review, 1, { not: "an array" }), "22023");
    await fails(finish(U2, S(30), "completed", { summary: "x".repeat(40_000) }), "22023");
  });
  it("lets a learner delete their own history and words", async () => {
    await as("authenticated", U1, "delete from public.tutor_vocab");
    await as("authenticated", U1, "delete from public.tutor_sessions where id = $1", [S(3)]);
    expect(await q("select 1 from public.tutor_sessions where id = $1", [S(3)])).toEqual([]);
    expect((await q("select count(*)::int as n from public.tutor_vocab where user_id = $1", [U1]))[0].n).toBe(0);
    expect((await q("select count(*)::int as n from public.tutor_sessions where user_id = $1", [U2]))[0].n).toBeGreaterThan(0);
  });
});

describe("tutor_purge (retention)", () => {
  it("erases transcripts older than 90 days and closes abandoned sessions", async () => {
    await q("update public.tutor_sessions set started_at = now() - interval '100 days', ends_at = now() - interval '100 days' + interval '5 minutes' where id = $1", [S(20)]);
    await q("update public.tutor_sessions set started_at = now() - interval '3 hours', ends_at = now() - interval '3 hours' + interval '5 minutes' where id = $1", [S(30)]);
    await as("service_role", null, "select public.tutor_purge()");
    const rows = await q<Row>("select id, status, transcript from public.tutor_sessions where id in ($1, $2) order by id", [S(20), S(30)]);
    expect(rows[0]).toMatchObject({ id: S(20), transcript: null, status: "completed" });
    expect(rows[1]).toMatchObject({ id: S(30), status: "interrupted" });
    await fails(as("authenticated", U1, "select public.tutor_purge()"), "42501");
  });
});

describe("rollback", () => {
  it("removes everything and the migration applies again", async () => {
    await db.exec(read("./rollback/0019_tutor_sessions_rollback.sql").replace(/do \$\$ begin[\s\S]*?end \$\$;/, ""));
    expect((await q("select to_regclass('public.tutor_sessions') as t"))[0].t).toBeNull();
    expect((await q("select count(*)::int as n from pg_proc where proname like 'tutor_%'"))[0].n).toBe(0);
    await db.exec(noCron(read("./migrations/0019_tutor_sessions.sql")));
    expect((await q("select to_regclass('public.tutor_vocab')::text as t"))[0].t).toBe("tutor_vocab");
  });
});
