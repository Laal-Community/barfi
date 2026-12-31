// Barfi tutor plans: free and Super (سوپر برفی). The database is the real rule (public.tutor_quota in
// supabase/migrations/0020_super_barfi.sql, keyed on the signed-in learner, Super from public.barfi_super_until); this
// file mirrors its numbers (a test checks they match) and asks it on the learner's behalf with THEIR OWN access token,
// so no service key is needed. Before the migration is run (or if the database can't be reached) an in-memory
// counter with the FREE limits takes over, per server instance.
//
// Privacy: only counters (learner, kind, time) are ever written; never a word of a call or a chat.
import { DEFAULT_SUPABASE_ANON, DEFAULT_SUPABASE_URL } from "./auth.js";

export type Plan = "free" | "plus" | "super";
export type QuotaKind = "call" | "chat";

const HOUR = 3600_000;
export const PLAN_LIMITS = {
  free: { callsPerDay: 1, callSeconds: 120, chatPerWindow: 5, chatWindow: "kabul-day" as const },
  plus: { callsPerDay: 2, callSeconds: 300, chatPerWindow: 15, chatWindow: "kabul-day" as const },
  super: { callsPerDay: 2, callSeconds: 300, chatPerWindow: 30, chatWindow: "rolling-12h" as const },
} satisfies Record<Plan, { callsPerDay: number; callSeconds: number; chatPerWindow: number; chatWindow: string }>;
/** Seconds a call may run past its limit before the server refuses its turns and voice (the client ends it at the limit). */
export const CALL_GRACE_S = 15;

export interface Quota { ok: boolean; plan: Plan; kind: QuotaKind; used: number; limit: number; remaining: number; resetAt: number; callSeconds: number; superUntil: number | null; plusUntil?: number | null; source: "db" | "memory" }

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

/** Start of the Asia/Kabul day (UTC+4:30, no daylight saving) holding `now`, and the next one. */
export function kabulDay(now: number): { start: number; next: number } {
  const off = 4.5 * HOUR;
  const start = Math.floor((now + off) / (24 * HOUR)) * 24 * HOUR - off;
  return { start, next: start + 24 * HOUR };
}

/** The in-memory stand-in (free limits only): used when the database can't answer. */
export class MemoryQuota {
  private hits = new Map<string, number[]>();
  check(user: string, kind: QuotaKind, take: boolean, now = Date.now()): Quota {
    const l = PLAN_LIMITS.free;
    const { start, next } = kabulDay(now);
    const k = `${user}:${kind}`;
    const list = (this.hits.get(k) ?? []).filter((t) => t >= start);
    const limit = kind === "call" ? l.callsPerDay : l.chatPerWindow;
    const ok = list.length < limit;
    if (ok && take) list.push(now);
    this.hits.set(k, list);
    if (this.hits.size > 5000) for (const [key, v] of this.hits) if (!v.some((t) => t >= start)) this.hits.delete(key);
    return { ok, plan: "free", kind, used: list.length, limit, remaining: Math.max(0, limit - list.length), resetAt: next, callSeconds: l.callSeconds, superUntil: null, source: "memory" };
  }
}

export type QuotaAnswer = { kind: "ok"; quota: Quota } | { kind: "off"; detail: string } | { kind: "error"; detail: string };

/** Ask public.tutor_quota as the learner (their Supabase access token). */
export async function askQuota(accessToken: string, kind: QuotaKind, take: boolean, env: Env = process.env, f: Fetch = fetch): Promise<QuotaAnswer> {
  const base = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, "");
  const apikey = (env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON).trim();
  try {
    const r = await f(`${base}/rest/v1/rpc/tutor_quota`, {
      method: "POST", signal: AbortSignal.timeout(3000),
      headers: { apikey, authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({ p_kind: kind, p_take: take }),
    });
    const text = await r.text();
    // the function is not there yet (migration 0020 not run)
    if (r.status === 404 || /PGRST202|Could not find the function/.test(text)) return { kind: "off", detail: `HTTP ${r.status}` };
    if (!r.ok) return { kind: "error", detail: `HTTP ${r.status} ${text.slice(0, 160)}` };
    const j = JSON.parse(text) as Record<string, unknown>;
    const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    if (typeof j.ok !== "boolean") return { kind: "error", detail: text.slice(0, 160) };
    return {
      kind: "ok",
      quota: {
        ok: j.ok, plan: j.plan === "super" ? "super" : j.plan === "plus" ? "plus" : "free", kind, used: n(j.used), limit: n(j.limit), remaining: n(j.remaining),
        resetAt: n(j.reset_at), callSeconds: n(j.call_seconds) || PLAN_LIMITS.free.callSeconds,
        superUntil: j.super_until == null ? null : n(j.super_until), plusUntil: j.plus_until == null ? null : n(j.plus_until), source: "db",
      },
    };
  } catch (e) {
    return { kind: "error", detail: e instanceof Error ? e.message : String(e) };
  }
}

/** Database first, the in-memory free limits when it can't answer. `onFallback` logs the reason (never any text). */
export class Quotas {
  constructor(private mem = new MemoryQuota(), private ask: typeof askQuota = askQuota) {}
  async check(user: string, accessToken: string, kind: QuotaKind, take: boolean, onFallback?: (detail: string) => void): Promise<Quota> {
    const a = await this.ask(accessToken, kind, take);
    if (a.kind === "ok") {
      // keep the memory counter in step, so a database hiccup later still counts today's uses
      if (take && a.quota.ok) this.mem.check(user, kind, true);
      return a.quota;
    }
    onFallback?.(`${a.kind}: ${a.detail}`);
    return this.mem.check(user, kind, take);
  }
}

/**
 * What the app may see. Super gets its plan and end only: no counts, no limits (owner rule: no counter for Super).
 * Plus and free get their counts (Plus's limits are shown, owner Dec 31 2026); Plus also carries its end date.
 */
export type PublicQuota =
  | { plan: "super"; superUntil: number | null }
  | { plan: "free"; kind: QuotaKind; remaining: number; limit: number; resetAt: number; callSeconds: number }
  | { plan: "plus"; kind: QuotaKind; remaining: number; limit: number; resetAt: number; callSeconds: number; plusUntil: number | null };
export function publicQuota(q: Quota): PublicQuota {
  if (q.plan === "super") return { plan: "super", superUntil: q.superUntil };
  const base = { kind: q.kind, remaining: q.remaining, limit: q.limit, resetAt: q.resetAt, callSeconds: q.callSeconds };
  return q.plan === "plus" ? { plan: "plus", ...base, plusUntil: q.plusUntil ?? null } : { plan: "free", ...base };
}

/** Ads: none exist yet. If ads are ever added, every ad slot must check this: Super users never see ads; Plus and free do. */
export const adsEnabledFor = (plan: Plan) => plan !== "super";
