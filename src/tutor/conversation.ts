// TutorConversationService over HTTP: talks to api/tutor.ts. The website uses its own /api/tutor; the Android app
// (served from https://localhost inside the APK) calls the public website's function. VITE_TUTOR_URL overrides both.
// No keys here: the server holds them. A signed-in learner's Supabase token is sent so limits are per learner.
import { isNative, PUBLIC_SITE } from "../lib/platform";
import { cloudEnabled, getSupabase } from "../lib/supabase";
import type { Api, TutorConversationService, TutorProblem } from "./types";

export const TUTOR_URL = (import.meta.env.VITE_TUTOR_URL as string | undefined)?.trim() || (isNative() ? `${PUBLIC_SITE}api/tutor` : `${import.meta.env.BASE_URL ?? "/"}api/tutor`);

const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;
const isJson = (r: Response) => (r.headers.get("content-type") ?? "").includes("application/json");

async function authHeader(): Promise<Record<string, string>> {
  if (!cloudEnabled) return {};
  try {
    const sb = await getSupabase();
    const token = (await sb?.auth.getSession())?.data.session?.access_token;
    return token ? { authorization: `Bearer ${token}` } : {};
  } catch { return {}; }
}

/** The last round trip's timing, for the session clock's server offset (timer.ts offsetFrom). */
export interface Stamp { sentAt: number; receivedAt: number }
export let lastStamp: Stamp = { sentAt: 0, receivedAt: 0 };

export function problemOf(status: number, error?: string): TutorProblem {
  if (status === 503 && error === "not-configured") return "unconfigured";
  if (status === 429) return error === "busy" ? "busy" : "rate-limited";
  if (status === 410) return "session-over";
  if (status === 404 || status === 405) return "unavailable";
  return "error";
}

async function post<T>(body: Record<string, unknown>, timeoutMs = 30_000): Promise<Api<T>> {
  if (offline()) return { ok: false, problem: "offline" };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const sentAt = Date.now();
    const r = await fetch(TUTOR_URL, {
      method: "POST", signal: ctl.signal,
      headers: { "content-type": "application/json", accept: "application/json", ...(await authHeader()) },
      body: JSON.stringify(body),
    });
    lastStamp = { sentAt, receivedAt: Date.now() };
    if (!isJson(r)) return { ok: false, problem: "unavailable" };
    const j = (await r.json()) as T & { error?: string };
    if (!r.ok) return { ok: false, problem: problemOf(r.status, j.error) };
    return { ok: true, value: j };
  } catch {
    return { ok: false, problem: offline() ? "offline" : "unavailable" };
  } finally { clearTimeout(timer); }
}

export const httpTutor: TutorConversationService = {
  async status() {
    if (offline()) return { configured: false, tts: false, serverNow: null, problem: "offline" };
    try {
      const sentAt = Date.now();
      const r = await fetch(TUTOR_URL, { headers: { accept: "application/json" } });
      lastStamp = { sentAt, receivedAt: Date.now() };
      if (!r.ok || !isJson(r)) return { configured: false, tts: false, serverNow: null, problem: "unavailable" };
      const j = (await r.json()) as { configured?: boolean; tts?: boolean; serverNow?: number };
      return { configured: !!j.configured, tts: !!j.tts, serverNow: typeof j.serverNow === "number" ? j.serverNow : null, problem: j.configured ? undefined : "unconfigured" };
    } catch { return { configured: false, tts: false, serverNow: null, problem: "unavailable" }; }
  },
  start: (input) => post({ action: "start", ...input }),
  turn: (input) => post({ action: "turn", ...input }),
  review: (input) => post({ action: "review", ...input }, 45_000),
  tts: (input) => post({ action: "tts", ...input }, 15_000),
};
