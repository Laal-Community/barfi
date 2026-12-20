// The admin learner list and activity as the server runs them: supabase/migrations/0005_admin.sql (is_admin) and
// 0012_admin_users.sql, in an in-memory Postgres (PGlite) on a small stand-in for Supabase's auth schema.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const read = (p: string) => readFileSync(new URL(`./migrations/${p}`, import.meta.url), "utf8");
const STUBS = `
  do $$ begin create role anon; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
  create schema if not exists auth;
  create table auth.users (id uuid primary key, email text, created_at timestamptz not null default now(),
    last_sign_in_at timestamptz, raw_app_meta_data jsonb);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create table public.profiles (id uuid primary key, display_name text not null default '', username text, avatar jsonb,
    level int not null default 1, total_xp int not null default 0, streak int not null default 0);
  create table public.entitlements (user_id uuid primary key, paid_gems int not null default 0, plus_until timestamptz);
  create table public.lesson_days (user_id uuid not null, day date not null, primary key (user_id, day));
`;
const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b", C = "00000000-0000-4000-8000-00000000000c";
let db: PGlite;

async function as(email: string | null, sql: string) {
  await db.exec(`select set_config('request.jwt.claims', '${email ? JSON.stringify({ email }) : ""}', false)`);
  return db.query<Record<string, unknown>>(sql);
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  await db.exec(read("0005_admin.sql"));
  await db.exec(read("0012_admin_users.sql"));
  await db.exec(`
    insert into auth.users (id, email, created_at, last_sign_in_at, raw_app_meta_data) values
      ('${A}', 'minanakwali@gmail.com', now() - interval '40 days', now(), '{"provider":"google"}'),
      ('${B}', 'b@example.com', now() - interval '2 days', null, '{"provider":"email"}'),
      ('${C}', 'c@example.com', now() - interval '1 hour', null, null);
    insert into public.profiles (id, display_name, username, level, total_xp, streak) values
      ('${A}', 'مینه', 'mina', 5, 800, 12), ('${B}', 'باران', null, 2, 90, 1);
    insert into public.entitlements (user_id, plus_until) values ('${B}', now() - interval '1 day'), ('${C}', now() + interval '10 days');
    insert into public.lesson_days values ('${A}', current_date), ('${A}', current_date - 1), ('${B}', current_date), ('${A}', current_date - 45);
  `);
});

describe("admin_users()", () => {
  it("refuses anyone who is not an admin", async () => {
    await expect(as("b@example.com", "select * from public.admin_users()")).rejects.toThrow(/not an admin/);
    await expect(as(null, "select * from public.admin_users()")).rejects.toThrow(/not an admin/);
  });

  it("lists every learner, newest first, with name, plan, provider and recent lessons", async () => {
    const { rows } = await as("minanakwali@gmail.com", "select * from public.admin_users()");
    expect(rows.map((r) => r.email)).toEqual(["c@example.com", "b@example.com", "minanakwali@gmail.com"]);
    const [c, b, a] = rows;
    expect(c).toMatchObject({ display_name: "", username: null, plan: "plus", level: 1, total_xp: 0, provider: "email", lessons_30d: 0, last_lesson: null });
    expect(b).toMatchObject({ display_name: "باران", plan: "free", provider: "email", lessons_30d: 1 });
    expect(a).toMatchObject({ display_name: "مینه", username: "mina", plan: "free", level: 5, total_xp: 800, streak: 12, provider: "google", lessons_30d: 2 });
  });
});

describe("admin_activity()", () => {
  it("refuses anyone who is not an admin", async () => {
    await expect(as("c@example.com", "select * from public.admin_activity(7)")).rejects.toThrow(/not an admin/);
  });

  it("gives one row per day, oldest first, with zero on quiet days, and caps the range", async () => {
    const { rows } = await as("minanakwali@gmail.com", "select day::text, learners from public.admin_activity(3)");
    expect(rows.map((r) => r.learners)).toEqual([0, 1, 2]);
    const all = await as("minanakwali@gmail.com", "select count(*)::int as n from public.admin_activity(5000)");
    expect(all.rows[0].n).toBe(730);
    const one = await as("minanakwali@gmail.com", "select count(*)::int as n from public.admin_activity(0)");
    expect(one.rows[0].n).toBe(1);
  });
});
