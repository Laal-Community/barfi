// Delete my account (supabase/migrations/0022_delete_my_account.sql) in an in-memory Postgres (PGlite): a learner
// deletes only their own account, their data goes with it through the foreign keys, gifted Super rows go, paid Super
// rows (the payment record) stay, an admin is refused, and a signed-out caller can't run it.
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
  create table public.entitlements (user_id uuid primary key references auth.users (id) on delete cascade, paid_gems int not null default 0, plus_until timestamptz, updated_at timestamptz not null default now());
  create table public.purchases (id uuid primary key, user_id uuid references auth.users (id) on delete cascade, product text, status text, paid_at timestamptz);
`;
const ADMIN = "00000000-0000-4000-8000-00000000000a";
const A = "00000000-0000-4000-8000-0000000000a1", B = "00000000-0000-4000-8000-0000000000b1";
const G = "00000000-0000-4000-8000-0000000000c1", P = "00000000-0000-4000-8000-0000000000d1";
let db: PGlite;
type Row = Record<string, unknown>;

async function as<T = Row>(user: { sub: string; email: string } | null, sql: string): Promise<T[]> {
  await db.exec(`select set_config('request.jwt.claims', '${user ? JSON.stringify(user) : ""}', false)`);
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  try { return (await db.query<T>(sql)).rows; } finally { await db.exec("reset role"); }
}
const fails = async (p: Promise<unknown>, code: string) => { const e = await p.then(() => null, (err: { code?: string }) => err); expect(e?.code).toBe(code); };
const count = async (sql: string) => Number((await db.query<{ n: number }>(`select count(*)::int as n from ${sql}`)).rows[0].n);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  await db.exec(read("0001_progress.sql"));
  await db.exec(read("0005_admin.sql"));
  await db.exec(noCron(read("0020_super_barfi.sql")));
  await db.exec(read("0022_delete_my_account.sql"));
  await db.exec(`insert into auth.users (id, email) values ('${ADMIN}', 'minanakwali@gmail.com'), ('${A}', 'a@example.com'),
      ('${B}', 'b@example.com'), ('${G}', 'Gift@Example.com'), ('${P}', 'paid@example.com');
    insert into public.progress (user_id, data) values ('${A}', '{}'), ('${B}', '{}'), ('${G}', '{}');
    insert into public.entitlements (user_id, paid_gems) values ('${A}', 5);
    insert into public.super_members (email, kind) values ('gift@example.com', 'gift');
    insert into public.super_members (email, kind, amount_afn) values ('paid@example.com', 'paid', 99);`);
});

describe("delete_my_account", () => {
  it("is not open to signed-out callers", async () => {
    await fails(as(null, "select public.delete_my_account()"), "42501");
    expect(await count("auth.users")).toBe(5);
  });

  it("deletes only the caller's account, and their data with it", async () => {
    const r = await as<{ r: Row }>({ sub: A, email: "a@example.com" }, "select public.delete_my_account() as r");
    expect(r[0].r).toEqual({ ok: true });
    expect(await count(`auth.users where id = '${A}'`)).toBe(0);
    expect(await count(`public.progress where user_id = '${A}'`)).toBe(0);
    expect(await count(`public.entitlements where user_id = '${A}'`)).toBe(0);
    expect(await count(`auth.users where id = '${B}'`)).toBe(1);
    expect(await count(`public.progress where user_id = '${B}'`)).toBe(1);
  });

  it("removes gifted Super but keeps the record of a paid one", async () => {
    await as({ sub: G, email: "gift@example.com" }, "select public.delete_my_account()");
    await as({ sub: P, email: "paid@example.com" }, "select public.delete_my_account()");
    expect(await count("public.super_members where email = 'gift@example.com'")).toBe(0);
    expect(await count("public.super_members where email = 'paid@example.com'")).toBe(1);
    expect(await count(`auth.users where id in ('${G}', '${P}')`)).toBe(0);
  });

  it("refuses an admin", async () => {
    await fails(as({ sub: ADMIN, email: "minanakwali@gmail.com" }, "select public.delete_my_account()"), "P0001");
    expect(await count(`auth.users where id = '${ADMIN}'`)).toBe(1);
  });
});
