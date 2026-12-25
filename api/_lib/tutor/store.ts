// The server's database writes for the tutor, with the service role key (SUPABASE_SERVICE_ROLE_KEY, already used by
// _lib/errlog.ts). Only one: opening a session through public.tutor_open (supabase/migrations/0019_tutor_sessions.sql),
// which stamps the start with the database's clock and enforces one live session per learner. Finishing is done by the
// learner's own app through RLS (src/tutor/progress.ts). Without the key, or before the migration is applied, the
// tutor still works: the session is stamped by this server and guarded in memory.
import { DEFAULT_SUPABASE_URL } from "./auth.js";
import type { Level } from "./contract.js";

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export type OpenResult =
  | { kind: "opened"; startedAt: number; endsAt: number }
  | { kind: "conflict"; id: string; endsAt: number }
  | { kind: "off" }
  | { kind: "error"; detail: string };

export function storeConfig(env: Env): { url: string; key: string } | null {
  const key = (env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!key) return null;
  return { url: (env.SUPABASE_URL || env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, ""), key };
}

export async function openSession(user: string, sid: string, level: Level, replace: boolean, env: Env = process.env, f: Fetch = fetch): Promise<OpenResult> {
  const cfg = storeConfig(env);
  if (!cfg) return { kind: "off" };
  const headers: Record<string, string> = { apikey: cfg.key, "content-type": "application/json" };
  if (cfg.key.startsWith("eyJ")) headers.authorization = `Bearer ${cfg.key}`;
  try {
    const r = await f(`${cfg.url}/rest/v1/rpc/tutor_open`, {
      method: "POST", headers, signal: AbortSignal.timeout(3000),
      body: JSON.stringify({ p_user: user, p_session: sid, p_level: level, p_replace: replace }),
    });
    const text = await r.text();
    // two starts at the same moment: the unique index refused the second
    if (r.status === 409 || /23505|tutor_sessions_one_active/.test(text)) return { kind: "conflict", id: "", endsAt: 0 };
    if (!r.ok) return { kind: "error", detail: `HTTP ${r.status} ${text.slice(0, 200)}` };
    const j = JSON.parse(text) as { ok?: boolean; conflict?: boolean; id?: string; started_at?: number; ends_at?: number };
    if (j.ok && Number.isFinite(j.started_at) && Number.isFinite(j.ends_at)) return { kind: "opened", startedAt: Number(j.started_at), endsAt: Number(j.ends_at) };
    if (j.conflict) return { kind: "conflict", id: String(j.id ?? ""), endsAt: Number(j.ends_at) || 0 };
    return { kind: "error", detail: text.slice(0, 200) };
  } catch (e) {
    return { kind: "error", detail: e instanceof Error ? e.message : String(e) };
  }
}
