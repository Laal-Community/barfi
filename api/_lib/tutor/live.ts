// Gemini Live (native audio, realtime) for the tutor call: the server mints a short-lived EPHEMERAL token, locked to
// one model and to Barfi's whole session setup (system instruction, voice, transcription, VAD), good for ONE session
// that must start within a minute and ends with the call. The app opens the Live WebSocket with that token; the
// GEMINI_API_KEY never leaves the server. No audio or text of the call passes through or is kept here.
//
// Docs: https://ai.google.dev/gemini-api/docs/ephemeral-tokens , https://ai.google.dev/api/live
// Env: GEMINI_API_KEY (required), GEMINI_LIVE_MODEL (default gemini-4-live), GEMINI_LIVE_VOICE (default Sulafat),
//      GEMINI_LIVE_ENABLED ("0" turns the Live call off: every call then uses the recorded-turn flow).
import type { Level, UiLang } from "./contract.js";
import { buildLiveSystemPrompt } from "./prompts.js";

type Env = Record<string, string | undefined>;

/**
 * gemini-4-live: on the free tier its RPM/RPD are "not set" (only 65k TPM), while gemini-live-1 allows just 5 RPM and
 * 20 sessions a day; both speak fa and ps (https://ai.google.dev/gemini-api/docs/rate-limits#gemini-4-live).
 */
export const DEFAULT_LIVE_MODEL = "gemini-4-live";
/** Prebuilt voice closest to the current English voice (Aura "asteria", warm female): Sulafat, "warm". */
export const DEFAULT_LIVE_VOICE = "Sulafat";
export const LIVE_WS_URL = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
const TOKENS_URL = "https://generativelanguage.googleapis.com/v1beta/auth_tokens";
/** The token may open its one session within this long. */
export const LIVE_START_WINDOW_MS = 60_000;
/** Hard ceiling of a token's life (a call is 5 minutes). */
export const LIVE_MAX_TOKEN_MS = 7 * 60_000;

export interface LiveConfig { key: string; model: string; voice: string }

export function liveConfig(env: Env = process.env): LiveConfig | null {
  const key = (env.GEMINI_API_KEY ?? "").trim();
  if (!key || (env.GEMINI_LIVE_ENABLED ?? "").trim() === "0") return null;
  const model = (env.GEMINI_LIVE_MODEL ?? "").trim().replace(/^models\//, "") || DEFAULT_LIVE_MODEL;
  const voice = (env.GEMINI_LIVE_VOICE ?? "").trim() || DEFAULT_LIVE_VOICE;
  return { key, model, voice };
}

export interface LiveContext { level: Level; lang: UiLang; name?: string; sessionId: string }

/** The BidiGenerateContentSetup locked into the token (the app's own setup message is ignored). Pure. */
export function buildLiveSetup(c: LiveConfig, ctx: LiveContext) {
  return {
    model: `models/${c.model}`,
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: c.voice } } },
    },
    systemInstruction: { parts: [{ text: buildLiveSystemPrompt(ctx) }] },
    realtimeInputConfig: {
      // the app only streams the microphone while it is the learner's turn (never while Barfi speaks)
      automaticActivityDetection: { silenceDurationMs: 700, prefixPaddingMs: 200 },
    },
    // text of both sides, for the captions and the end-of-call review on screen only (never saved)
    inputAudioTranscription: {},
    outputAudioTranscription: {},
  };
}

export type LiveFailKind = "quota" | "unavailable" | "timeout" | "auth" | "config" | "network";
export class LiveError extends Error {
  constructor(public kind: LiveFailKind, public status: number, msg: string) { super(msg); }
}

/** What a failed token request means (status + Google's error status text). Pure. */
export function classifyLiveHttp(status: number, body: string): LiveFailKind {
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(body)) return "quota";
  if (status === 401 || status === 403) return "auth";
  if (status === 400 || status === 404) return "config";
  if (status === 408 || status === 504) return "timeout";
  return "unavailable";
}

export interface LiveGrant {
  /** The ephemeral token (auth_tokens name): use as access_token on LIVE_WS_URL. */
  token: string;
  model: string;
  url: string;
  /** Server ms: open the session before this. */
  startBy: number;
  /** Server ms: the token (and its session) stops working here. */
  expiresAt: number;
}

/**
 * Mint a one-use ephemeral token for this call. `callEndsAt` (server ms) bounds its life. Throws LiveError.
 * Only the kind of failure is ever logged by callers, never the token.
 */
export async function mintLiveToken(c: LiveConfig, ctx: LiveContext, callEndsAt: number, f: typeof fetch = fetch, now = Date.now(), timeoutMs = 4000): Promise<LiveGrant> {
  const expiresAt = Math.min(now + LIVE_MAX_TOKEN_MS, Math.max(now + LIVE_START_WINDOW_MS, callEndsAt + 30_000));
  const startBy = now + LIVE_START_WINDOW_MS;
  const body = {
    uses: 1,
    expireTime: new Date(expiresAt).toISOString(),
    newSessionExpireTime: new Date(startBy).toISOString(),
    bidiGenerateContentSetup: buildLiveSetup(c, ctx),
  };
  let r: Response;
  try {
    r = await f(TOKENS_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": c.key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    const name = (e as Error)?.name ?? "";
    throw new LiveError(name === "TimeoutError" || name === "AbortError" ? "timeout" : "network", 0, `token request failed: ${name}`);
  }
  const text = await r.text().catch(() => "");
  if (!r.ok) throw new LiveError(classifyLiveHttp(r.status, text), r.status, `token ${r.status}: ${googleStatus(text)}`);
  let name = "";
  try { name = String((JSON.parse(text) as { name?: unknown }).name ?? ""); } catch { /* below */ }
  if (!name) throw new LiveError("unavailable", r.status, "token response without a name");
  return { token: name, model: c.model, url: LIVE_WS_URL, startBy, expiresAt };
}

/** Google's error status word only (e.g. RESOURCE_EXHAUSTED), never the message body. */
function googleStatus(text: string): string {
  try { return String((JSON.parse(text) as { error?: { status?: string } }).error?.status ?? "").slice(0, 40); } catch { return ""; }
}
