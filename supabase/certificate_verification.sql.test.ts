// Certificate verification and the Super badge (supabase/migrations/0023_certificate_verification.sql) in an in-memory
// Postgres (PGlite): a learner registers a certificate they earned (one id per track, made by the server), anyone can
// verify it without signing in, an admin can revoke it, nothing private leaks, and super_badges answers only who is
// Super right now.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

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
`;
const ADMIN = "00000000-0000-4000-8000-00000000000a", A = "00000000-0000-4000-8000-0000000000a1", B = "00000000-0000-4000-8000-0000000000b2";
const S = "00000000-0000-4000-8000-000000000005", X = "00000000-0000-4000-8000-000000000006";
let db: PGlite;
type Row = Record<string, unknown>;
type User = { sub: string; email: string } | null;

async function as<T = Row>(user: User, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec(`select set_config('request.jwt.claims', '${user ? JSON.stringify(user) : ""}', false)`);
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec("reset role"); }
}
const admin = { sub: ADMIN, email: "minanakwali@gmail.com" };
const a = { sub: A, email: "a@example.com" };
const b = { sub: B, email: "b@example.com" };
const sup = { sub: S, email: "super@example.com" };
const NAMES = { fa: "زبان انگلیسی · A1", ps: "انګلیسي ژبه · A1", en: "English A1" };
const issue = async (u: User, track = "en:a1", finals = ["final-a1"], name = "Wali M Minanak", no = "BRF-K7QM-3XRT") =>
  (await as<{ r: Row }>(u, "select public.certificate_issue($1, $2, $3::date, $4, $5::jsonb, $6::text[]) as r",
    [track, no, "2026-12-29", name, JSON.stringify(NAMES), finals]))[0].r;
const verify = async (u: User, id: string) => (await as<{ r: Row }>(u, "select public.verify_certificate($1) as r", [id]))[0].r;
const fails = async (p: Promise<unknown>, re: RegExp) => { const e = await p.then(() => null, (err: Error) => err); expect(e?.message ?? "").toMatch(re); };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  await db.exec(read("0001_progress.sql"));
  await db.exec(read("0005_admin.sql"));
  await db.exec(noCron(read("0020_super_barfi.sql")));
  await db.exec(read("0023_certificate_verification.sql"));
  await db.exec(read("0023_certificate_verification.sql")); // idempotent
  await db.exec(`insert into auth.users (id, email) values ('${ADMIN}', 'minanakwali@gmail.com'), ('${A}', 'a@example.com'),
      ('${B}', 'b@example.com'), ('${S}', 'super@example.com'), ('${X}', 'expired@example.com');
    insert into public.progress (user_id, data) values ('${A}', '{"completed": ["l1", "final-a1", "final-a2"]}'), ('${B}', '{"completed": []}');
    insert into public.super_members (email, kind, until) values ('super@example.com', 'gift', null), ('expired@example.com', 'paid', now() - interval '1 day');`);
});

describe("certificate verification", () => {
  let id = "";
  it("registers an earned certificate with a 16-character server id, the same one every time", async () => {
    const r = await issue(a);
    id = String(r.id);
    expect(id).toMatch(/^[2-9A-HJ-NP-Z]{16}$/);
    expect(r).toMatchObject({ issued_on: "2026-12-29", revoked: false });
    expect((await issue(a)).id).toBe(id);
  });

  it("refuses a track whose finals are not in the learner's saved progress, and anonymous callers", async () => {
    await fails(issue(b), /not_earned/);
    await fails(issue(a, "en:b1", ["final-b1"]), /not_earned/);
    await fails(issue(null), /permission denied|sign in/);
  });

  it("verifies without signing in: name, track names, day, number; nothing private", async () => {
    const v = await verify(null, id);
    expect(v).toMatchObject({ status: "valid", id, name: "Wali M Minanak", names: NAMES, issued_on: "2026-12-29", cert_no: "BRF-K7QM-3XRT", super: false });
    expect(JSON.stringify(v)).not.toMatch(new RegExp(`${A}|a@example\\.com`));
    expect(Object.keys(v).sort()).toEqual(["cert_no", "id", "issued_on", "name", "names", "revoked_on", "status", "super", "track"]);
  });

  it("accepts the id with dashes, spaces, lower case or as a pasted link; anything else is not found", async () => {
    const dashed = id.match(/.{4}/g)!.join("-");
    expect((await verify(null, dashed.toLowerCase())).status).toBe("valid");
    expect((await verify(null, `https://barfiaf.vercel.app/verify/${dashed}`)).status).toBe("valid");
    expect(await verify(null, "AAAA-AAAA-AAAA-AAAA")).toEqual({ status: "not_found" });
    expect(await verify(null, "x'; drop table public.certificates; --")).toEqual({ status: "not_found" });
  });

  it("updates the name on a valid certificate (same id)", async () => {
    expect((await issue(a, "en:a1", ["final-a1"], "Wali Mohammad Minanak")).id).toBe(id);
    expect((await verify(null, id)).name).toBe("Wali Mohammad Minanak");
  });

  it("learners read only their own rows and can't write the table", async () => {
    expect((await as(a, "select id from public.certificates")).length).toBe(1);
    expect((await as(b, "select id from public.certificates")).length).toBe(0);
    await fails(as(a, "insert into public.certificates (id, user_id, track_key, learner_name, issued_on) values ('ABCDEFGHJKLMNPQR', $1, 'x', 'x', current_date)", [A]), /permission denied/);
    await fails(as(null, "select id from public.certificates"), /permission denied/);
  });

  it("only an admin revokes; a revoked certificate says so and keeps its name; restoring makes it valid", async () => {
    await fails(as(a, "select public.admin_certificate_revoke($1, true, 'x')", [id]), /not an admin/);
    await as(admin, "select public.admin_certificate_revoke($1, true, 'copied')", [id]);
    expect(await verify(null, id)).toMatchObject({ status: "revoked", name: "Wali Mohammad Minanak" });
    expect((await issue(a)).revoked).toBe(true);
    await as(admin, "select public.admin_certificate_revoke($1, false)", [id]);
    expect((await verify(null, id)).status).toBe("valid");
  });

  it("shows the Super badge on the verify answer only while Super is active", async () => {
    await db.exec(`insert into public.progress (user_id, data) values ('${S}', '{"completed": ["final-a1"]}')`);
    const sid = String((await issue(sup)).id);
    expect((await verify(null, sid)).super).toBe(true);
    await db.exec("update public.super_members set until = now() - interval '1 minute' where email = 'super@example.com'");
    expect((await verify(null, sid)).super).toBe(false);
    await db.exec("update public.super_members set until = null where email = 'super@example.com'");
  });
});

describe("super_badges", () => {
  it("answers only the given learners who are Super right now (not expired, not free)", async () => {
    const r = await as<{ id: string }>(a, "select public.super_badges($1::uuid[]) as id", [[A, B, S, X, S]]);
    expect(r.map((x) => x.id)).toEqual([S]);
  });
  it("counts Super bought in the app too, until it ends", async () => {
    await db.exec(`insert into public.entitlements (user_id, plus_until) values ('${B}', now() + interval '3 days')`);
    expect((await as<{ id: string }>(a, "select public.super_badges($1::uuid[]) as id", [[B]])).map((x) => x.id)).toEqual([B]);
    await db.exec(`update public.entitlements set plus_until = now() - interval '1 second' where user_id = '${B}'`);
    expect((await as(a, "select public.super_badges($1::uuid[]) as id", [[B]])).length).toBe(0);
  });
  it("is not open to anonymous callers", async () => {
    await fails(as(null, "select public.super_badges($1::uuid[])", [[S]]), /permission denied/);
  });
});
