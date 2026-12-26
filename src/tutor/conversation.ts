// TutorConversationService over HTTP: talks to api/tutor.ts. The website uses its own /api/tutor; the Android app
// (served from https://localhost inside the APK) calls the public website's function. VITE_TUTOR_URL overrides both.
// No keys here: the server holds them. A signed-in learner's Supabase access token is sent so limits are per learner
// and the session is recorded under their account.
//
// Network handling: each call has a timeout; turns are retried (network errors, 5xx, timeouts) with a short backoff
// while the session still has time, a "busy" answer waits for Retry-After once, and an expired sign-in token is
// refreshed once. The review is retried more patiently and, if the server still cannot be reached, an honest review
// is built on the device from what the session collected, so a finished session is never lost.
import { isNative, PUBLIC_SITE } from "../lib/platform";
import { cloudEnabled, getSupabase } from "../lib/supabase";
import { fallbackReview } from "../../api/_lib/tutor/schemas";
import { noteQuota } from "./plan";
import type { Api, Correction, Level, Review, StartedSession, TtsStream, Turn, TurnInput, TurnReply, TutorConversationService, TutorProblem, UiLang } from "./types";

export const TUTOR_URL = (import.meta.env.VITE_TUTOR_URL as string | undefined)?.trim() || (isNative() ? `${PUBLIC_SITE}api/tutor` : `${import.meta.env.BASE_URL ?? "/"}api/tutor`);

/** The last round trip's timing, for the session clock's server offset (timer.ts offsetFrom). */
export interface Stamp { sentAt: number; receivedAt: number }
export let lastStamp: Stamp = { sentAt: 0, receivedAt: 0 };

export function problemOf(status: number, error?: string): TutorProblem {
  if (status === 503 && error === "not-configured") return "unconfigured";
  if (status === 401 && error === "sign-in") return "sign-in";
  if (status === 429 && error === "limit") return "limit"; // the free plan's calls/messages are used up (offer Super)
  if (status === 429) return error === "busy" ? "busy" : "rate-limited";
  if (status === 409) return "busy"; // a live session already exists (another tab or device)
  if (status === 410) return "session-over";
  if (status === 404 || status === 405) return "unavailable";
  if (status === 0) return "unavailable";
  return "error";
}

export interface HttpTutorDeps {
  url: string;
  fetch: typeof fetch;
  /** The learner's Supabase access token (null for guests); `refresh` forces a new one. */
  token(refresh?: boolean): Promise<string | null>;
  online(): boolean;
  sleep(ms: number): Promise<void>;
  now(): number;
}

type Raw = { status: number; json: Record<string, unknown> | null; retryAfter: number };

const RETRYABLE = (r: Raw) => r.status === 0 || r.status === 502 || r.status === 503 && r.json?.error === "auth-unavailable" || r.status === 504 || r.status === 500;

/** The level and language inside a session token (read only, for the on-device review; the server verifies tokens). */
export function tokenClaims(token: string): { lvl: Level; lang: UiLang } | null {
  try {
    const body = token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
    const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body), (ch) => ch.charCodeAt(0)))) as { lvl?: string; lang?: string };
    const lvl = c.lvl === "intermediate" || c.lvl === "advanced" ? c.lvl : "beginner";
    return { lvl, lang: c.lang === "ps" ? "ps" : "fa" };
  } catch { return null; }
}

export function createHttpTutor(d: HttpTutorDeps): TutorConversationService & { reviewWithSource(input: { token: string; history: Turn[]; notes: Correction[] }): Promise<Api<{ review: Review; source: "model" | "fallback" | "device" }>> } {
  async function once(body: Record<string, unknown>, timeoutMs: number, refresh = false): Promise<Raw> {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const token = await d.token(refresh).catch(() => null);
      const sentAt = d.now();
      const r = await d.fetch(d.url, {
        method: "POST", signal: ctl.signal,
        headers: { "content-type": "application/json", accept: "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      });
      lastStamp = { sentAt, receivedAt: d.now() };
      const isJson = (r.headers.get("content-type") ?? "").includes("application/json");
      const json = isJson ? ((await r.json().catch(() => null)) as Record<string, unknown> | null) : null;
      if (!isJson) return { status: r.ok ? 404 : r.status, json: null, retryAfter: 0 }; // not our function (static host)
      return { status: r.status, json, retryAfter: Number(r.headers.get("retry-after")) || 0 };
    } catch {
      return { status: 0, json: null, retryAfter: 0 };
    } finally { clearTimeout(timer); }
  }

  /** POST with retries. `until` (device ms) bounds the whole attempt. */
  async function post<T>(body: Record<string, unknown>, o: { timeoutMs: number; retries: number; until?: number; waitBusy?: boolean }): Promise<Api<T>> {
    if (!d.online()) return { ok: false, problem: "offline" };
    let refreshed = false, waited = false;
    for (let attempt = 0; ; attempt++) {
      const r = await once(body, o.timeoutMs, false);
      // the plan the server answered with (free: remaining; Super: plan only), for the screens and the Super status
      if (body.action === "start" && r.json) noteQuota("call", r.status === 429 ? r.json : r.json.quota);
      if (r.status >= 200 && r.status < 300 && r.json) return { ok: true, value: r.json as T };
      if (r.status === 401 && r.json?.error === "sign-in" && !refreshed) {
        refreshed = true;
        const again = await once(body, o.timeoutMs, true);
        if (again.status >= 200 && again.status < 300 && again.json) return { ok: true, value: again.json as T };
        return { ok: false, problem: problemOf(again.status, again.json?.error as string | undefined) };
      }
      const left = o.until ? o.until - d.now() : Infinity;
      if (r.status === 429 && r.json?.error === "busy" && o.waitBusy && !waited && left > 6000) {
        waited = true;
        await d.sleep(Math.min(4000, Math.max(1000, r.retryAfter * 1000)));
        continue;
      }
      if (!RETRYABLE(r) || attempt >= o.retries || left < 3000) {
        if (r.status === 0) return { ok: false, problem: d.online() ? "unavailable" : "offline" };
        return { ok: false, problem: problemOf(r.status, r.json?.error as string | undefined) };
      }
      if (!d.online()) return { ok: false, problem: "offline" };
      await d.sleep(Math.min(3000, 600 * 2 ** attempt));
    }
  }

  async function reviewWithSource(input: { token: string; history: Turn[]; notes: Correction[] }): Promise<Api<{ review: Review; source: "model" | "fallback" | "device" }>> {
    const r = await post<{ review: Review; source?: "model" | "fallback" }>({ action: "review", ...input }, { timeoutMs: 45_000, retries: 3, waitBusy: true });
    if (r.ok && r.value.review) return { ok: true, value: { review: r.value.review, source: r.value.source ?? "model" } };
    // offline or the server is unreachable: the session is still finished and reviewed from what it collected
    if (!r.ok && (r.problem === "offline" || r.problem === "unavailable" || r.problem === "error" || r.problem === "busy" || r.problem === "rate-limited")) {
      const c = tokenClaims(input.token) ?? { lvl: "beginner" as Level, lang: "fa" as UiLang };
      return { ok: true, value: { review: fallbackReview({ level: c.lvl, lang: c.lang, history: input.history, notes: input.notes }), source: "device" } };
    }
    return r.ok ? { ok: false, problem: "error" } : r;
  }

  return {
    async status() {
      if (!d.online()) return { configured: false, tts: false, serverNow: null, problem: "offline" };
      try {
        const sentAt = d.now();
        const r = await d.fetch(d.url, { headers: { accept: "application/json" } });
        lastStamp = { sentAt, receivedAt: d.now() };
        if (!r.ok || !(r.headers.get("content-type") ?? "").includes("application/json")) return { configured: false, tts: false, serverNow: null, problem: "unavailable" };
        const j = (await r.json()) as { configured?: boolean; tts?: boolean; live?: boolean; serverNow?: number };
        return { configured: !!j.configured, tts: !!j.tts, live: !!j.live, serverNow: typeof j.serverNow === "number" ? j.serverNow : null, problem: j.configured ? undefined : "unconfigured" };
      } catch { return { configured: false, tts: false, serverNow: null, problem: "unavailable" }; }
    },
    start: (input) => post<StartedSession>({ action: "start", ...input }, { timeoutMs: 30_000, retries: 1, waitBusy: false }),
    intro: (input: { token: string }) => post<{ reply: TurnReply; serverNow: number; deadline: number }>({ action: "intro", ...input }, { timeoutMs: 30_000, retries: 1, waitBusy: true }),
    turn: (input: TurnInput) => post<{ reply: TurnReply; serverNow: number; deadline: number }>(
      { action: "turn", ...input }, { timeoutMs: 25_000, retries: 2, waitBusy: true, until: d.now() + Math.max(4000, input.secondsLeft * 1000 + 15_000) }),
    async review(input) {
      const r = await reviewWithSource(input);
      return r.ok ? { ok: true, value: { review: r.value.review } } : r;
    },
    reviewWithSource,
    tts: (input) => post({ action: "tts", ...input }, { timeoutMs: 15_000, retries: 0 }),
    async ttsStream(input, signal) {
      if (!d.online()) return { ok: false, problem: "offline" };
      // the wait for the first byte is bounded; the rest of the line may take as long as it plays
      const ctl = new AbortController();
      const abort = () => ctl.abort();
      signal?.addEventListener("abort", abort);
      const timer = setTimeout(abort, 10_000);
      try {
        const token = await d.token(false).catch(() => null);
        const r = await d.fetch(d.url, {
          method: "POST", signal: ctl.signal,
          headers: { "content-type": "application/json", accept: "audio/pcm, application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({ action: "tts", stream: true, ...input }),
        });
        clearTimeout(timer);
        const ct = r.headers.get("content-type") ?? "";
        if (r.ok && ct.startsWith("audio/pcm")) {
          const rate = Number(/rate=(\d+)/.exec(ct)?.[1]) || 24_000;
          return { ok: true, value: { kind: "pcm", rate, provider: r.headers.get("x-tts-provider") ?? "", chunks: bodyChunks(r, () => signal?.removeEventListener("abort", abort)) } as TtsStream };
        }
        signal?.removeEventListener("abort", abort);
        const json = ct.includes("application/json") ? ((await r.json().catch(() => null)) as Record<string, unknown> | null) : null;
        if (r.ok && json && typeof json.audio === "string" && typeof json.mime === "string")
          return { ok: true, value: { kind: "encoded", mime: json.mime, audio: json.audio, words: Array.isArray(json.words) ? (json.words as { text: string; start: number }[]) : null } };
        if (!json) return { ok: false, problem: r.ok ? "unavailable" : problemOf(r.status) };
        return { ok: false, problem: problemOf(r.status, json.error as string | undefined) };
      } catch {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        return { ok: false, problem: signal?.aborted ? "error" : d.online() ? "unavailable" : "offline" };
      }
    },
  };
}

/** A response body as chunks. Reader-based (Safari/WebViews can't async-iterate a ReadableStream); a WebView with no
 *  streaming body gets the whole line as one chunk. */
async function* bodyChunks(r: Response, done: () => void): AsyncIterable<Uint8Array> {
  try {
    const body = r.body as ReadableStream<Uint8Array> | null;
    if (!body || typeof body.getReader !== "function") { yield new Uint8Array(await r.arrayBuffer()); return; }
    const reader = body.getReader();
    try { for (;;) { const { done: end, value } = await reader.read(); if (end) return; if (value?.length) yield value; } }
    finally { try { reader.releaseLock(); } catch { /* already released */ } }
  } finally { done(); }
}

export async function supabaseToken(refresh = false): Promise<string | null> {
  if (!cloudEnabled) return null;
  try {
    const sb = await getSupabase();
    if (!sb) return null;
    if (refresh) return (await sb.auth.refreshSession()).data.session?.access_token ?? null;
    return (await sb.auth.getSession()).data.session?.access_token ?? null;
  } catch { return null; }
}

export const httpTutor = createHttpTutor({
  url: TUTOR_URL,
  fetch: (...a) => fetch(...a),
  token: supabaseToken,
  online: () => typeof navigator === "undefined" || navigator.onLine !== false,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  now: () => Date.now(),
});

// ---------------------------------------------------------------------------------------------------------------
// Optional server speech-to-text (api/stt.ts, Groq Whisper): only for devices without on-device recognition. The
// recording is sent once for this utterance and never stored. Returns null when the server has no STT or is out of
// quota, so the app offers typing instead.

export const STT_URL = TUTOR_URL.replace(/tutor$/, "stt");

export async function serverTranscribe(input: { token: string; audio: Blob; lang?: string }, d: Pick<HttpTutorDeps, "fetch" | "token" | "online"> = { fetch: (...a) => fetch(...a), token: supabaseToken, online: () => typeof navigator === "undefined" || navigator.onLine !== false }, url = STT_URL): Promise<{ text: string; confidence: number | null } | null> {
  if (!d.online() || input.audio.size > 1_500_000 || input.audio.size < 1000) return null;
  const bytes = new Uint8Array(await input.audio.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  try {
    const t = await d.token().catch(() => null);
    const r = await d.fetch(url, {
      method: "POST", signal: AbortSignal.timeout(20_000),
      headers: { "content-type": "application/json", accept: "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) },
      body: JSON.stringify({ token: input.token, audio: btoa(bin), mime: input.audio.type || "audio/webm", lang: input.lang ?? "en" }),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { text?: string; confidence?: number | null };
    return typeof j.text === "string" ? { text: j.text, confidence: typeof j.confidence === "number" ? j.confidence : null } : null;
  } catch { return null; }
}
