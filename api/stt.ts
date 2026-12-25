// Barfi voice tutor: optional server speech-to-text, a FALLBACK for devices where on-device recognition is missing
// (browsers without the Web Speech API, Android phones without a speech service). Groq Whisper
// (whisper-large-v3-turbo) transcribes one short utterance; the audio is forwarded once and never stored or logged.
//
// GET  /api/stt → { configured }
// POST /api/stt { token, audio: base64, mime: "audio/webm" | "audio/ogg" | "audio/mp4" | "audio/wav" | "audio/mpeg", lang?: "en" }
//      Authorization: Bearer <Supabase access token> when signed in (the tutor session token must belong to the caller)
//      → 200 { text, confidence, language, seconds }
// Only inside a live tutor session (the signed token from /api/tutor start, until the deadline + 15 s). Audio ≤ ~1.5 MB
// (about a minute of compressed speech). Errors: 400 bad input, 401 bad-session / sign-in, 410 session-over,
// 413 too-large, 429 rate-limited, 503 not-configured / stt-unavailable (the app falls back to typing).
// Env: GROQ_API_KEY (shared with the chat provider), GROQ_STT_MODEL (default whisper-large-v3-turbo), GROQ_BASE_URL,
// GROQ_STT_MAX_RPD (default 100, the free plan's daily requests). Cloudflare Workers AI Whisper could be a second
// provider later (not wired).
import { logServerError } from "./_lib/errlog.js";
import { DEFAULT_GROQ_BASE, LlmError, transcribe } from "./_lib/llm/index.js";
import { Budget } from "./_lib/llm/router.js";
import { AuthVerifier } from "./_lib/tutor/auth.js";
import { RateLimiter, allowedOrigin, clientIp } from "./_lib/tutor/limits.js";
import { TURN_GRACE_MS, checkSession, sessionSecret } from "./_lib/tutor/session.js";

interface Req { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } }
interface Res { status(code: number): Res; setHeader(name: string, value: string): void; json(body: unknown): void; end(): void }

export const MAX_AUDIO_BYTES = 1_500_000;
const MIMES = /^audio\/(webm|ogg|mp4|m4a|x-m4a|aac|wav|x-wav|mpeg|mp3)(;\s*codecs=[\w.,-]+)?$/i;

const auth = new AuthVerifier();
const ipLimit = new RateLimiter(40, 10 * 60_000);
const userLimit = new RateLimiter(30, 10 * 60_000);
const sessionLimit = new RateLimiter(40, 20 * 60_000);
let daily: { max: number; budget: Budget } | null = null;
let coolUntil = 0;

export type SttInput = { token: string; audio: Uint8Array; mime: string; lang: string };

/** Validate the body: base64 audio of an allowed type and size. */
export function validateStt(body: unknown): { ok: true; value: SttInput } | { ok: false; status: number; error: string } {
  let b = body;
  if (typeof b === "string") {
    if (b.length > MAX_AUDIO_BYTES * 1.4 + 4096) return { ok: false, status: 413, error: "too-large" };
    try { b = JSON.parse(b); } catch { return { ok: false, status: 400, error: "bad-json" }; }
  }
  if (!b || typeof b !== "object" || Array.isArray(b)) return { ok: false, status: 400, error: "bad-body" };
  const x = b as Record<string, unknown>;
  if (typeof x.token !== "string" || !x.token || x.token.length > 1000) return { ok: false, status: 400, error: "no-session" };
  const mime = typeof x.mime === "string" ? x.mime.trim().toLowerCase() : "";
  if (!MIMES.test(mime)) return { ok: false, status: 400, error: "bad-mime" };
  if (typeof x.audio !== "string" || !x.audio) return { ok: false, status: 400, error: "no-audio" };
  const b64 = x.audio.replace(/^data:[^,]*,/, "");
  if (b64.length > Math.ceil(MAX_AUDIO_BYTES / 3) * 4 + 4) return { ok: false, status: 413, error: "too-large" };
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(b64)) return { ok: false, status: 400, error: "bad-audio" };
  const audio = new Uint8Array(Buffer.from(b64, "base64"));
  if (audio.length < 1000) return { ok: false, status: 400, error: "too-short" };
  const lang = x.lang === undefined ? "en" : typeof x.lang === "string" && /^[a-z]{2}$/.test(x.lang) ? x.lang : "";
  if (!lang) return { ok: false, status: 400, error: "bad-lang" };
  return { ok: true, value: { token: x.token, audio, mime: mime.split(";")[0], lang } };
}

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const o = req.headers.origin;
  const origin = allowedOrigin(Array.isArray(o) ? o[0] : o, process.env);
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "content-type, authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  if (req.method === "OPTIONS") { res.status(204).end(); return; }
  const key = (process.env.GROQ_API_KEY ?? "").trim();
  const secret = sessionSecret(process.env);
  if (req.method === "GET") return res.status(200).json({ configured: !!(key && secret) });
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!key || !secret) return res.status(503).json({ error: "not-configured" });

  const now = Date.now();
  const ip = clientIp(req.headers, req.socket?.remoteAddress);
  if (ipLimit.limited(ip, now)) return res.status(429).json({ error: "rate-limited" });
  const v = validateStt(req.body);
  if (!v.ok) return res.status(v.status).json({ error: v.error });
  const caller = await auth.caller(req.headers.authorization);
  if (caller.kind === "invalid") return res.status(401).json({ error: "sign-in" });
  if (caller.kind === "unavailable") return res.status(503).json({ error: "auth-unavailable" });
  const user = caller.kind === "user" ? caller.id : null;
  const s = checkSession(v.value.token, secret, user, now, TURN_GRACE_MS);
  if (!s.ok) return res.status(s.status).json({ error: s.error });
  if ((user && userLimit.limited(user, now)) || sessionLimit.limited(s.claims.sid, now)) return res.status(429).json({ error: "rate-limited" });

  const max = Number(process.env.GROQ_STT_MAX_RPD ?? 100);
  if (!daily || daily.max !== max) daily = { max, budget: new Budget(Number.isFinite(max) ? max : 100, 24 * 3600_000) };
  if (coolUntil > now || !daily.budget.take(now)) return res.status(503).json({ error: "stt-unavailable" });

  try {
    const t = await transcribe(v.value.audio, v.value.mime, {
      key, base: (process.env.GROQ_BASE_URL ?? "").trim() || DEFAULT_GROQ_BASE, model: (process.env.GROQ_STT_MODEL ?? "").trim() || undefined, language: v.value.lang, timeoutMs: 15_000,
    });
    return res.status(200).json({ text: t.text.slice(0, 1200), confidence: t.confidence, language: t.language, seconds: t.seconds });
  } catch (e) {
    const err = e instanceof LlmError ? e : null;
    if (err?.kind === "quota" || err?.kind === "rate-limited") {
      coolUntil = Date.now() + Math.max(err.kind === "quota" ? 3600_000 : 20_000, err.retryAfterMs);
      return res.status(503).json({ error: "stt-unavailable" });
    }
    await logServerError({ source: "api/stt", message: (err ? `${err.kind}: ${err.message}` : String(e)).slice(0, 300) });
    return res.status(502).json({ error: err?.kind === "timeout" ? "timeout" : "upstream" });
  }
}
