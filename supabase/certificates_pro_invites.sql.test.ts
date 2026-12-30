// supabase/migrations/0024_certificates_and_pro_invites.sql in an in-memory Postgres (PGlite), on top of the migrations
// it builds on: the certificate rule (and that it matches the app's rule for every track), the cleanup of certificates
// that are no longer given, the 2-invite unlock, the pro invite link (3 friends = one free month of Super for the
// inviter only, normal invites never count), that only genuinely new learners count as a referral, and the rollback.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { getOutline, COURSE_IDS } from "../src/content";
import { tracksOf } from "../src/share/milestones";
import { certEligible } from "../src/share/certRules";

const read = (p: string) => readFileSync(new URL(`./migrations/${p}`, import.meta.url), "utf8");
const readRollback = (p: string) => readFileSync(new URL(`./rollback/${p}`, import.meta.url), "utf8");
const noCron = (sql: string) => sql.replace(/^create extension if not exists pg_cron;$/m, "").replace(/^select cron\.schedule\(.*\);$/gm, "");
const STUBS = `
  do $$ begin create role anon; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
  do $$ begin create role service_role; exception when duplicate_object then null; end $$;
  create schema if not exists extensions;
  create extension if not exists pgcrypto schema extensions;
  create schema if not exists auth;
  create table auth.users (id uuid primary key, email text, created_at timestamptz not null default now(), email_confirmed_at timestamptz);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;
  grant usage on schema auth to authenticated, anon, service_role;
  grant usage on schema public to authenticated, anon, service_role;
  create table public.profiles (id uuid primary key, display_name text, username text, avatar jsonb, level int, streak int);
  create table public.follows (follower_id uuid not null, followee_id uuid not null, primary key (follower_id, followee_id));
  create table public.lesson_days (user_id uuid not null, day date not null, primary key (user_id, day));
`;
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ANA = u(1), OLD = u(2), BEN = u(3), CAL = u(4); // inviters
const F = [u(11), u(12), u(13), u(14)];               // Ana's pro-link friends
const N = [u(21), u(22), u(23)];                       // Ben's normal-link friends
const P = [u(31), u(32), u(33)];                       // Cal's pro-link friends (Cal already has Super)
const SELF = u(41);                                    // a friend on Ana's phone
// Learners who open Ben's or Ana's link: X[0] had an account 3 hours before opening it, X[1] made theirs after opening
// it, X[2] is new but the app already knew them (signed in / progress), X[3] (1 hour old) and X[4] (2 minutes old) type
// the code in the app.
const X = [u(51), u(52), u(53), u(54), u(55)];
let db: PGlite;
type Row = Record<string, unknown>;

async function as<T = Row>(user: string | null, sql: string, params: unknown[] = [], ip = "203.0.113.7"): Promise<T[]> {
  await db.query(`select set_config('request.jwt.claims', $1, false), set_config('request.headers', $2, false)`,
    [user ? JSON.stringify({ sub: user }) : "", JSON.stringify({ "x-forwarded-for": ip })]);
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec("reset role"); }
}
const one = async <T = unknown>(user: string | null, sql: string, params: unknown[] = []) => (await as<{ r: T }>(user, sql, params))[0].r;
const fails = async (p: Promise<unknown>, re: RegExp) => { const e = await p.then(() => null, (err: Error) => err); expect(e?.message ?? "").toMatch(re); };
const NAMES = { fa: "x", ps: "x", en: "x" };
const issue = (user: string, track: string, finals: string[]) =>
  one<Row>(user, "select public.certificate_issue($1, null, current_date, 'Wali M Minanak', $2::jsonb, $3::text[]) as r", [track, JSON.stringify(NAMES), finals]);
const status = (user: string) => one<Row>(user, "select public.invite_status('dev-' || $1::text) as r", [user]);
const gems = async (id: string) => Number((await db.query<{ g: number }>("select bonus_gems as g from public.entitlements where user_id = $1", [id])).rows[0]?.g ?? 0);
const superUntil = async (id: string) => (await db.query<{ ms: string | null }>("select public.barfi_super_until($1)::text as ms", [id])).rows[0].ms;
/** A friend opens the link 2 hours ago (before their account was made), accepts `code`, finishes a first lesson and
 *  claims the prize (from their own phone unless `device`). */
async function join(friend: string, code: string, device = `dev-${friend}`, openedAgo: number | null = 7200, existing = false) {
  await as(friend, "select public.buddy_accept($1, $2, $3, $4)", [code, device, openedAgo, existing]);
  await db.exec(`insert into public.lesson_days (user_id, day) values ('${friend}', current_date) on conflict do nothing`);
  return one<string>(friend, "select public.referral_claim($1) as r", [device]);
}

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(STUBS);
  for (const f of ["0001_progress.sql", "0005_admin.sql", "0008_study_buddies.sql", "0011_referral_links.sql"]) await db.exec(read(f));
  await db.exec(noCron(read("0020_super_barfi.sql")));
  await db.exec(read("0023_certificate_verification.sql"));
  const users = [ANA, OLD, BEN, CAL].map((id) => `('${id}', '${id}@x.af', now() - interval '60 days', now())`)
    .concat([...F, ...N, ...P, SELF, X[2], X[3]].map((id) => `('${id}', '${id}@x.af', now() - interval '1 hour', now())`))
    .concat([`('${X[0]}', 'x0@x.af', now() - interval '3 hours', now())`, `('${X[1]}', 'x1@x.af', now() - interval '30 minutes', now())`,
      `('${X[4]}', 'x4@x.af', now() - interval '2 minutes', now())`]);
  await db.exec(`insert into auth.users (id, email, created_at, email_confirmed_at) values ${users.join(",")};
    insert into public.progress (user_id, data) values ('${ANA}', '{"completed": ["final-a1-3", "final-a2-1", "final-a2-2", "final-b1-1"]}'),
      ('${OLD}', '{"completed": ["final-a1-3", "final-b1-1"]}');
    insert into public.entitlements (user_id, plus_until) values ('${CAL}', now() + interval '10 days');`);
  // Certificates registered before 0024: Old had English A1 (no longer given) and B1 (still given).
  await db.exec(`insert into public.certificates (id, user_id, track_key, learner_name, issued_on) values
    ('AAAABBBBCCCCDDDD', '${OLD}', 'en:a1-1', 'Old', current_date), ('EEEEFFFFGGGGHHHH', '${OLD}', 'en:b1-1', 'Old', current_date),
    ('JJJJKKKKLLLLMMMM', '${OLD}', 'de:de-a0-1', 'Old', current_date), ('NNNNPPPPQQQQRRRR', '${OLD}', 'code:python', 'Old', current_date)`);
  await db.exec(read("0024_certificates_and_pro_invites.sql"));
  await db.exec(read("0024_certificates_and_pro_invites.sql")); // idempotent
}, 60_000);

describe("which tracks give a certificate", () => {
  it("the server rule and the app rule agree on every track of every course", async () => {
    const keys = COURSE_IDS.flatMap((c) => tracksOf(getOutline(c, "fa")).map((t) => ({ t, key: t.key })));
    expect(keys.length).toBeGreaterThan(20);
    for (const { t, key } of keys) {
      const server = (await db.query<{ ok: boolean }>("select public.certificate_track_eligible($1) as ok", [key])).rows[0].ok;
      expect([key, server]).toEqual([key, certEligible(t)]);
    }
  });
  it("never A0 or A1; A2 and up; whole sub-courses", async () => {
    const ok = async (k: string) => (await db.query<{ ok: boolean }>("select public.certificate_track_eligible($1) as ok", [k])).rows[0].ok;
    for (const k of ["en:abc", "en:a1-1", "de:de-a0-1", "de:de-a1-1", "tr:tr-a0-1", "tr:tr-a1-1", "en:a1", "", "en:b1-1; drop"]) expect([k, await ok(k)]).toEqual([k, false]);
    for (const k of ["en:a2-1", "en:b1-1", "en:c1-1", "en:cursive", "de:de-b2-1", "tr:tr-c1-1", "code:python", "code:git"]) expect([k, await ok(k)]).toEqual([k, true]);
  });
});

describe("certificates from before", () => {
  it("deletes the ones no longer given and keeps the rest, marked as kept", async () => {
    const rows = (await db.query<{ track_key: string; before_invites: boolean }>("select track_key, before_invites from public.certificates order by track_key")).rows;
    expect(rows).toEqual([{ track_key: "code:python", before_invites: true }, { track_key: "en:b1-1", before_invites: true }]);
    expect(await one(null, "select public.verify_certificate('AAAA-BBBB-CCCC-DDDD') as r")).toEqual({ status: "not_found" });
    expect(((await one<Row>(null, "select public.verify_certificate('EEEEFFFFGGGGHHHH') as r")).status)).toBe("valid");
  });
  it("a kept certificate is answered without invites", async () => {
    expect((await issue(OLD, "en:b1-1", ["final-b1-1"])).id).toBe("EEEEFFFFGGGGHHHH");
    expect((await status(OLD)).kept).toEqual(["code:python", "en:b1-1"]);
  });
  it("an A1 certificate can't be registered again", async () => {
    await fails(issue(OLD, "en:a1-1", ["final-a1-3"]), /not_eligible/);
  });
});

describe("pro invites and the certificate unlock", () => {
  let pro = "", normal = "";
  it("a new certificate is locked until 2 friends joined and finished a lesson", async () => {
    await fails(issue(ANA, "en:a2-1", ["final-a2-1", "final-a2-2"]), /locked/);
    expect(await status(ANA)).toMatchObject({ invites: 0, cert_needed: 2, cert_unlocked: false, pro_count: 0, pro_needed: 3, pro_claimed: false, pro_until: null });
  });
  it("gives each learner a pro code that never equals a normal code", async () => {
    pro = String((await status(ANA)).pro_code);
    normal = await one<string>(ANA, "select public.buddy_my_code('device-of-ana-0001') as r");
    expect(pro).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
    expect(pro).not.toBe(normal);
    expect(await one<string>(ANA, "select public.pro_invite_my_code('device-of-ana-0001') as r")).toBe(pro);
    await fails(db.query("insert into public.invite_codes (user_id, code) values ($1, $2)", [BEN, pro]), /invite code taken|duplicate/);
    expect(await one(null, "select public.referral_link_open($1, $2, '{}'::jsonb) as r", [pro, "0123456789abcdef0123456789abcdef"])).toBe(true);
    expect(((await as<Row>(F[0], "select * from public.buddy_preview($1)", [pro]))[0]).id).toBe(ANA);
  });
  it("blocks a pro self-invite and a friend on the inviter's own phone", async () => {
    await fails(as(ANA, "select public.buddy_accept($1, 'device-of-ana-0001')", [pro]), /own code/);
    expect(await join(SELF, pro, "device-of-ana-0001")).toBe("blocked");
  });
  it("counts pro friends for gems and the certificate unlock", async () => {
    expect(await join(F[0], pro)).toBe("rewarded");
    expect(await gems(F[0])).toBe(200);
    expect(await status(ANA)).toMatchObject({ invites: 1, cert_unlocked: false, pro_count: 1 });
    expect(await join(F[1], pro)).toBe("rewarded");
    expect(await status(ANA)).toMatchObject({ invites: 2, cert_unlocked: true, pro_count: 2, pro_claimed: false });
    expect((await issue(ANA, "en:a2-1", ["final-a2-1", "final-a2-2"])).id).toMatch(/^[2-9A-HJ-NP-Z]{16}$/);
    await fails(issue(ANA, "en:a1-1", ["final-a1-3"]), /not_eligible/);
  });
  it("the 3rd pro friend gives the INVITER one free month of Super, once; the friends get none", async () => {
    expect(await superUntil(ANA)).toBeNull();
    expect(await join(F[2], pro)).toBe("rewarded");
    const s = await status(ANA);
    expect(s).toMatchObject({ pro_count: 3, pro_claimed: true });
    const days = (Number(s.pro_until) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(27);
    expect(days).toBeLessThan(32);
    expect(await superUntil(ANA)).toBe(String(s.pro_until));
    for (const f of [F[0], F[1], F[2], SELF]) expect(await superUntil(f)).toBeNull();
    expect(await join(F[3], pro)).toBe("rewarded");
    expect((await status(ANA)).pro_until).toBe(s.pro_until);
    expect(await gems(ANA)).toBe(800);
  });
  it("normal invites count for certificates but never for the free month", async () => {
    const code = await one<string>(BEN, "select public.buddy_my_code('device-of-ben-0001') as r");
    for (const f of N) expect(await join(f, code)).toBe("rewarded");
    expect(await status(BEN)).toMatchObject({ invites: 3, cert_unlocked: true, pro_count: 0, pro_claimed: false });
    expect(await superUntil(BEN)).toBeNull();
  });
  it("extends Super the inviter already has", async () => {
    const before = Number(await superUntil(CAL));
    const code = String((await status(CAL)).pro_code);
    for (const f of P) expect(await join(f, code)).toBe("rewarded");
    const after = Number(await superUntil(CAL));
    const added = (after - before) / 86_400_000;
    expect(added).toBeGreaterThan(27);
    expect(added).toBeLessThan(32);
  });
  it("learners can't read others' pro codes or the rewards table", async () => {
    expect((await as(BEN, "select code from public.pro_invite_codes")).length).toBe(1);
    await fails(as(ANA, "select * from public.pro_invite_rewards"), /permission denied/);
    await fails(as(ANA, "select public.pro_invite_grant($1)", [ANA]), /permission denied/);
    await fails(as(null, "select public.invite_status(null)"), /permission denied|not signed in/);
  });
});

describe("only genuinely new learners count", () => {
  const counted = (friend: string, inviter: string) => one<boolean>(friend, "select public.referral_counted($1) as r", [inviter]);
  it("an account made before the link was opened gets no referral: no gems, no certificate or pro count", async () => {
    const pro = String((await status(ANA)).pro_code);
    const before = await status(ANA), anaGems = await gems(ANA);
    expect(await join(X[0], pro, undefined, 3600)).toBe("none");
    expect(await counted(X[0], ANA)).toBe(false);
    expect(await gems(X[0])).toBe(0);
    expect(await gems(ANA)).toBe(anaGems);
    expect(await status(ANA)).toMatchObject({ invites: before.invites, pro_count: before.pro_count });
    // they are still study buddies
    expect((await db.query("select 1 from public.follows where follower_id = $1 and followee_id = $2", [X[0], ANA])).rows.length).toBe(1);
  });
  it("an account made after opening the link counts", async () => {
    const code = await one<string>(BEN, "select public.buddy_my_code('device-of-ben-0001') as r");
    const before = (await status(BEN)).invites as number;
    expect(await join(X[1], code, undefined, 3600)).toBe("rewarded");
    expect(await counted(X[1], BEN)).toBe(true);
    expect(await status(BEN)).toMatchObject({ invites: before + 1 });
  });
  it("a learner the app already knew when the link was opened (signed in or with progress) doesn't count", async () => {
    const code = await one<string>(BEN, "select public.buddy_my_code('device-of-ben-0001') as r");
    expect(await join(X[2], code, undefined, 7200, true)).toBe("none");
    expect(await counted(X[2], BEN)).toBe(false);
  });
  it("a typed code counts only for an account made in the last minutes", async () => {
    const code = await one<string>(BEN, "select public.buddy_my_code('device-of-ben-0001') as r");
    expect(await join(X[3], code, undefined, null)).toBe("none");
    expect(await join(X[4], code, undefined, null)).toBe("rewarded");
  });
  it("an open time further back than 7 days or in the future can't make an old account new", async () => {
    await db.exec(`insert into auth.users (id, email, created_at, email_confirmed_at) values ('${u(56)}', 'x6@x.af', now() - interval '6 days', now())`);
    const code = await one<string>(CAL, "select public.buddy_my_code('device-of-cal-0001') as r");
    expect(await join(u(56), code, undefined, 99_999_999)).toBe("rewarded"); // opened ≤ 7 days ago is the most it can claim
    await db.exec(`insert into auth.users (id, email, created_at, email_confirmed_at) values ('${u(57)}', 'x7@x.af', now() - interval '8 days', now())`);
    expect(await join(u(57), code, undefined, 99_999_999)).toBe("none");
    await db.exec(`insert into auth.users (id, email, created_at, email_confirmed_at) values ('${u(58)}', 'x8@x.af', now() - interval '1 hour', now())`);
    expect(await join(u(58), code, undefined, -99_999)).toBe("none");
  });
  it("referral_counted needs a signed-in learner", async () => {
    await fails(as(null, "select public.referral_counted($1)", [ANA]), /permission denied/);
  });
});

describe("rollback", () => {
  it("puts the earlier functions back and removes what 0024 added", async () => {
    await db.exec(readRollback("0024_certificates_and_pro_invites_rollback.sql"));
    const left = (await db.query<{ n: string }>(`select proname as n from pg_proc where proname in
      ('invite_status', 'pro_invite_grant', 'certificate_track_eligible', 'invite_code_owner', 'pro_invite_my_code', 'referral_counted')`)).rows;
    expect((await db.query<{ n: number }>("select pronargs as n from pg_proc where proname = 'buddy_accept'")).rows).toEqual([{ n: 2 }]);
    expect(left).toEqual([]);
    expect(await superUntil(ANA)).toBeNull();
    const code = await one<string>(BEN, "select public.buddy_my_code('device-of-ben-0001') as r");
    expect(((await as<Row>(SELF, "select * from public.buddy_preview($1)", [code]))[0]).id).toBe(BEN);
    expect(String((await issue(ANA, "en:a1-1", ["final-a1-3"])).id)).toMatch(/^[2-9A-HJ-NP-Z]{16}$/);
  });
});
