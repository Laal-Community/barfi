// The learner's tutor plan as the server last told it (api/tutor.ts: action "quota", and the quota/limit in every start
// and chat answer). Free: remaining calls/messages (shown); Super: only the plan (no counter, owner rule). The server
// enforces the limits; this only drives what the screens say. Super's end also updates the app's one Super status
// (lib/superPlan.ts → unlimited energy).
import { create } from "zustand";
import { applyTutorPlan } from "../lib/superPlan";
import { TUTOR_URL } from "./conversation";
import { supabaseToken } from "./conversation";

export type TutorQuota =
  | { plan: "super"; superUntil: number | null }
  | { plan: "free"; kind?: "call" | "chat"; remaining: number; limit: number; resetAt: number; callSeconds: number };

interface PlanState { plan: "free" | "super" | null; call: TutorQuota | null; chat: TutorQuota | null; checkedAt: number }
export const useTutorPlan = create<PlanState>(() => ({ plan: null, call: null, chat: null, checkedAt: 0 }));

const isQuota = (q: unknown): q is TutorQuota => !!q && typeof q === "object" && ((q as TutorQuota).plan === "super" || (q as TutorQuota).plan === "free");

/** Take a quota from a server answer (or a 429 limit answer) for `kind`. */
export function noteQuota(kind: "call" | "chat", q: unknown) {
  if (!isQuota(q)) return;
  applyTutorPlan(q);
  useTutorPlan.setState((s) => ({ plan: q.plan, [kind]: q, ...(q.plan === "super" ? { call: q, chat: q } : {}), checkedAt: Date.now(), ...(q.plan === "free" && s.plan === "super" ? { [kind === "call" ? "chat" : "call"]: null } : {}) }));
}

/** Ask the server for the plan and today's remaining (signed-in only). */
export async function fetchTutorPlan(d: { url?: string; fetch?: typeof fetch; token?: () => Promise<string | null> } = {}): Promise<void> {
  const token = await (d.token ?? supabaseToken)().catch(() => null);
  if (!token) return;
  try {
    const r = await (d.fetch ?? fetch)(d.url ?? TUTOR_URL, { method: "POST", headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ action: "quota" }), signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return;
    const j = (await r.json()) as { call?: unknown; chat?: unknown };
    noteQuota("call", j.call); noteQuota("chat", j.chat);
  } catch { /* offline: keep what we had */ }
}

/** Free calls last this long; Super calls 5 minutes. Before the server answered: free. */
export const callMinutes = (q: TutorQuota | null) => (q?.plan === "super" ? 5 : q?.plan === "free" ? Math.round(q.callSeconds / 60) : 2);
