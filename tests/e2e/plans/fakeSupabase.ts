// A stand-in for Barfi's Supabase in the browser tests of plans and discount codes: EVERY migration in
// supabase/migrations (0025 included) runs in an in-memory Postgres (PGlite), and the app's REST/RPC calls are answered
// by running the REAL SQL functions as the signed-in learner (request.jwt.claims), like PostgREST does. Auth is a
// fixed session per test user. Nothing leaves the machine.
import { readFileSync, readdirSync } from "node:fs";
import type { Page, Route } from "@playwright/test";
import { PGlite } from "../../../node_modules/@electric-sql/pglite/dist/index.js";
import { pgcrypto } from "../../../node_modules/@electric-sql/pglite/dist/contrib/pgcrypto.js";

export const SB = "https://sb.e2e.test";
const DIR = new URL("../../../supabase/migrations/", import.meta.url);
const STUBS = `
  do $$ begin create role anon; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
  do $$ begin create role service_role; exception when duplicate_object then null; end $$;
  create schema if not exists extensions; create extension if not exists pgcrypto schema extensions;
  create schema if not exists auth;
  create table auth.users (id uuid primary key, email text, created_at timestamptz not null default now(), email_confirmed_at timestamptz,
    last_sign_in_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb);
  create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid, provider text, created_at timestamptz default now());
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select coalesce(auth.jwt()->>'role', 'anon') $$;
  grant usage on schema auth to authenticated, anon, service_role; grant usage on schema public to authenticated, anon, service_role;
  create schema if not exists cron; create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ select 1::bigint $$;
  create function cron.unschedule(a text) returns boolean language sql as $$ select true $$;
`;
export interface User { id: string; email: string }
export const USERS = {
  admin: { id: "00000000-0000-4000-8000-0000000000a1", email: "minanakwali@gmail.com" },
  free: { id: "00000000-0000-4000-8000-0000000000f1", email: "free@e2e.af" },
  plus: { id: "00000000-0000-4000-8000-0000000000b1", email: "plus@e2e.af" },
  sup: { id: "00000000-0000-4000-8000-0000000000c1", email: "super@e2e.af" },
  buyer: { id: "00000000-0000-4000-8000-0000000000d1", email: "buyer@e2e.af" },
} satisfies Record<string, User>;

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
export const tokenOf = (u: User) => `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 86400 })}.e2e`;
const userOfToken = (auth: string | undefined): User | null => {
  const m = /^Bearer\s+(\S+)/i.exec(auth ?? "");
  if (!m) return null;
  try { const p = JSON.parse(Buffer.from(m[1].split(".")[1], "base64url").toString()); return p.sub ? { id: p.sub, email: p.email } : null; } catch { return null; }
};
const authUser = (u: User) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: "2026-12-01T00:00:00Z", app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2026-12-01T00:00:00Z" });
export const sessionOf = (u: User) => ({ access_token: tokenOf(u), refresh_token: `r-${u.id}`, token_type: "bearer", expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, user: authUser(u) });

/** Functions that return rows (select * from fn()). */
const SETOF = new Set(["admin_discount_list", "admin_super_list", "plan_badges", "super_badges", "admin_list", "admin_users", "admin_activity", "admin_sales", "admin_errors"]);

export class FakeSupabase {
  db!: PGlite;
  calls: string[] = [];
  async start() {
    this.db = new PGlite({ extensions: { pgcrypto } });
    await this.db.exec(STUBS);
    for (const f of readdirSync(DIR).filter((x) => /^\d{4}_.*\.sql$/.test(x)).sort()) {
      await this.db.exec(readFileSync(new URL(f, DIR), "utf8").replace(/^create extension if not exists pg_cron;$/gm, "").replace(/create extension if not exists pgcrypto[^;]*;/g, ""));
    }
    await this.db.exec(`insert into auth.users (id, email) values ${Object.values(USERS).map((u) => `('${u.id}', '${u.email}')`).join(", ")};
      insert into public.admins (email) values ('${USERS.admin.email}') on conflict do nothing;`);
    return this;
  }
  /** Run SQL as a learner (or as the database owner with null). */
  async as<T = Record<string, unknown>>(u: User | null, sql: string, params: unknown[] = []): Promise<T[]> {
    if (!u) return (await this.db.query<T>(sql, params)).rows;
    await this.db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: u.id, email: u.email, role: "authenticated" })]);
    await this.db.exec("set role authenticated");
    try { return (await this.db.query<T>(sql, params)).rows; } finally { await this.db.exec("reset role"); }
  }
  async rpc(u: User | null, fn: string, args: Record<string, unknown>) {
    const keys = Object.keys(args);
    const call = `public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`;
    const vals = keys.map((k) => (args[k] !== null && typeof args[k] === "object" && !Array.isArray(args[k]) ? JSON.stringify(args[k]) : args[k]));
    if (SETOF.has(fn)) return this.as(u, `select * from ${call}`, vals);
    const r = await this.as<{ r: unknown }>(u, `select ${call} as r`, vals);
    return r[0]?.r ?? null;
  }
  /** Learner u signed in on this page, with the backend answering. */
  async attach(page: Page, u: User | null) {
    if (u) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, ["barfi-auth", JSON.stringify(sessionOf(u))]);
    await page.route(`${SB}/**`, (route) => this.handle(route, u));
    await page.route("**/api/tutor", (route) => this.tutor(route));
  }
  private async tutor(route: Route) {
    const u = userOfToken(route.request().headers().authorization);
    if (!u) return route.fulfill({ status: 401, json: { error: "sign-in" } });
    const pub = (q: Record<string, unknown>) => q.plan === "super" ? { plan: "super", superUntil: q.super_until }
      : { plan: q.plan, kind: q.kind, remaining: q.remaining, limit: q.limit, resetAt: q.reset_at, callSeconds: q.call_seconds, ...(q.plan === "plus" ? { plusUntil: q.plus_until } : {}) };
    const call = await this.rpc(u, "tutor_quota", { p_kind: "call", p_take: false }) as Record<string, unknown>;
    const chat = await this.rpc(u, "tutor_quota", { p_kind: "chat", p_take: false }) as Record<string, unknown>;
    return route.fulfill({ json: { plan: call.plan, call: pub(call), chat: pub(chat), serverNow: Date.now() } });
  }
  private async handle(route: Route, signedIn: User | null) {
    const req = route.request(), url = new URL(req.url()), path = url.pathname;
    const u = userOfToken(req.headers().authorization) ?? null;
    this.calls.push(`${req.method()} ${path}`);
    if (path.startsWith("/auth/v1/user")) return signedIn ? route.fulfill({ json: authUser(signedIn) }) : route.fulfill({ status: 401, json: { msg: "no" } });
    if (path.startsWith("/auth/v1/token")) return signedIn ? route.fulfill({ json: sessionOf(signedIn) }) : route.fulfill({ status: 400, json: { error: "invalid_grant" } });
    if (path.startsWith("/auth/v1/logout")) return route.fulfill({ status: 204, body: "" });
    if (path.startsWith("/auth/")) return route.fulfill({ json: {} });
    const rpc = /^\/rest\/v1\/rpc\/([a-z_0-9]+)$/.exec(path);
    if (rpc) {
      let args: Record<string, unknown> = {};
      try { args = req.postDataJSON() ?? {}; } catch { /* GET */ }
      try {
        return route.fulfill({ json: await this.rpc(u, rpc[1], args) });
      } catch (e) {
        const err = e as { code?: string; message?: string };
        if (err.code === "42883") return route.fulfill({ status: 404, json: { code: "PGRST202", message: `Could not find the function public.${rpc[1]}` } });
        const status = err.code === "42501" ? 403 : 400;
        return route.fulfill({ status, json: { code: err.code ?? "P0001", message: err.message ?? "error" } });
      }
    }
    if (path === "/rest/v1/progress" && req.method() === "GET" && u) {
      const rows = await this.as(u, "select user_id, data, updated_at from public.progress where user_id = auth.uid()");
      const single = (req.headers().accept ?? "").includes("vnd.pgrst.object");
      return single ? (rows[0] ? route.fulfill({ json: rows[0] }) : route.fulfill({ status: 406, json: { code: "PGRST116", message: "no rows" } })) : route.fulfill({ json: rows });
    }
    if (req.method() === "GET") return route.fulfill({ json: [] });
    return route.fulfill({ status: 201, json: [] });
  }
}
