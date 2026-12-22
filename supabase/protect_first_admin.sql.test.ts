// The protected first admin as the server enforces it: supabase/migrations/0015_protect_first_admin.sql on top of
// 0005_admin.sql, in an in-memory Postgres (PGlite) with a small stand-in for Supabase's auth schema and roles.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PROTECTED_ADMIN_EMAIL } from "../src/lib/adminConfig";

const read = (p: string) => readFileSync(new URL(`./migrations/${p}`, import.meta.url), "utf8");
const STUBS = `
  do $$ begin create role anon; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
  create schema if not exists auth;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
`;
let db: PGlite;
const as = async (email: string, sql: string, params: unknown[] = []) => {
  await db.exec(`select set_config('request.jwt.claims', '${JSON.stringify({ email })}', false)`);
  return db.query<Record<string, unknown>>(sql, params);
};
const fails = async (p: Promise<unknown>, code: string) => {
  const e = await p.then(() => null, (err: { code?: string }) => err);
  expect(e?.code).toBe(code);
};
const emails = async () => (await db.query<{ email: string }>("select email from public.admins order by email")).rows.map((r) => r.email);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  await db.exec(read("0005_admin.sql"));
  await db.exec(read("0015_protect_first_admin.sql"));
  await db.exec(read("0015_protect_first_admin.sql")); // safe to run again
  await db.exec("insert into public.admins (email) values ('b@example.com'), ('c@example.com')");
});

describe("0015: the first admin can't be removed", () => {
  it("uses the same email as the app", () => {
    expect(read("0015_protect_first_admin.sql")).toContain(`'${PROTECTED_ADMIN_EMAIL}'`);
  });
  it("admin_remove refuses it (any case, padded) with 42501, but still removes others", async () => {
    for (const e of [PROTECTED_ADMIN_EMAIL, "  MinanakWali@GMAIL.com "])
      await fails(as("b@example.com", "select public.admin_remove($1)", [e]), "42501");
    await as("b@example.com", "select public.admin_remove($1)", ["c@example.com"]);
    expect(await emails()).toEqual(["b@example.com", PROTECTED_ADMIN_EMAIL]);
  });
  it("blocks a direct delete, rename or truncate of the row", async () => {
    await fails(db.query("delete from public.admins where email = $1", [PROTECTED_ADMIN_EMAIL]), "42501");
    await fails(db.query("update public.admins set email = 'x@example.com' where email = $1", [PROTECTED_ADMIN_EMAIL]), "42501");
    await fails(db.query("truncate public.admins"), "42501");
    await db.query("update public.admins set added_by = 'setup' where email = $1", [PROTECTED_ADMIN_EMAIL]);
    await db.query("delete from public.admins where email = 'b@example.com'");
    expect(await emails()).toEqual([PROTECTED_ADMIN_EMAIL]);
  });
  it("keeps RLS on and no table grants for the app's roles", async () => {
    const r = await db.query<{ rls: boolean }>("select relrowsecurity as rls from pg_class where oid = 'public.admins'::regclass");
    expect(r.rows[0].rls).toBe(true);
    const g = await db.query("select 1 from information_schema.role_table_grants where table_name = 'admins' and grantee in ('anon','authenticated')");
    expect(g.rows).toHaveLength(0);
  });
});
