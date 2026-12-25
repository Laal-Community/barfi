// Barfi voice tutor: a Vercel serverless function (Node runtime). The app talks; this asks the configured LLM
// (Gonka or Gemini, api/_lib/llm.ts) and, when configured, a cloud voice (api/_lib/tts.ts). All keys stay here.
//
// GET  /api/tutor                         → { configured, tts, serverNow }
// POST /api/tutor { action: "start", level, lang, name?, recent? }
//        → { token, sessionId, startedAt, deadline, serverNow, reply }        (the server starts the 5-minute clock)
// POST /api/tutor { action: "turn", token, history, text, confidence?, alternatives?, explainIn?, secondsLeft }
//        → { reply, serverNow, deadline }                                     (refused with 410 after the deadline)
// POST /api/tutor { action: "review", token, history, notes }  → { review }
// POST /api/tutor { action: "tts", token, text, rate }         → { provider, mime, audio, words }   (optional)
//
// Speech recognition and the device voice run on the phone or in the browser; no audio is ever sent here (the
// optional cloud voice sends Barfi's TEXT and returns audio). Requests are validated and rate limited per learner
// (a Supabase sign-in token, verified with Supabase) or per IP for guests.
import { randomUUID } from "node:crypto";
import { logServerError } from "./_lib/errlog.js";
import { LlmError, extractJson, providerFromEnv, type LlmMessage } from "./_lib/llm.js";
import { synthesize, ttsProviderFromEnv } from "./_lib/tts.js";
import {
  RateLimiter, REVIEW_GRACE_MS, SESSION_MS, TURN_GRACE_MS, allowedOrigin, introUserPrompt, normalizeReview, normalizeTurn,
  reviewSystemPrompt, reviewUserPrompt, sessionSecret, signSession, tutorSystemPrompt, turnUserPrompt, validateReview,
  validateStart, validateTts, validateTurn, verifySession, type Turn,
} from "./_lib/tutor/engine.js";

interface Req { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } }
interface Res { status(code: number): Res; setHeader(name: string, value: string): void; json(body: unknown): void; end(): void }

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "https://nrtferunhimpklnshqtk.supabase.co").replace(/\/+$/, "");
// The publishable (anon) key is public by design (it is in the app); it is only used to ask Supabase who a token belongs to.
const SUPABASE_ANON = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_NxP3PFzkU3rDscgK2og90Q_lsBfdOXa";

const limits = {
  startUser: new RateLimiter(8, 60 * 60_000), startDay: new RateLimiter(20, 24 * 60 * 60_000), startGuest: new RateLimiter(4, 60 * 60_000),
  turn: new RateLimiter(45, 10 * 60_000), perSession: new RateLimiter(70, SESSION_MS + REVIEW_GRACE_MS),
  review: new RateLimiter(10, 60 * 60_000), tts: new RateLimiter(90, 10 * 60_000),
};

// Who a Supabase access token belongs to (cached a few minutes so each turn does not ask again).
const who = new Map<string, { id: string | null; until: number }>();
async function userOf(req: Req): Promise<string | null> {
  const h = req.headers.authorization;
  const auth = Array.isArray(h) ? h[0] : h;
  const token = auth?.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || token.length > 4000) return null;
  const now = Date.now();
  const hit = who.get(token);
  if (hit && hit.until > now) return hit.id;
  let id: string | null = null;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 2500);
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_ANON, authorization: `Bearer ${token}` }, signal: ctl.signal });
    clearTimeout(t);
    if (r.ok) id = ((await r.json()) as { id?: string }).id ?? null;
  } catch { /* treat as a guest */ }
  who.set(token, { id, until: now + 5 * 60_000 });
  if (who.size > 5000) for (const [k, v] of who) if (v.until <= now) who.delete(k);
  return id;
}

const toMessages = (history: Turn[]): LlmMessage[] => history.map((t) => ({ role: t.role === "barfi" ? "assistant" : "user", content: t.text }));

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const o = req.headers.origin;
  const origin = allowedOrigin(Array.isArray(o) ? o[0] : o, process.env);
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "content-type, authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Max-Age", "600");
  }
  if (req.method === "OPTIONS") { res.status(204).end(); return; }

  const llm = providerFromEnv();
  const secret = sessionSecret(process.env);
  if (req.method === "GET") return res.status(200).json({ configured: !!(llm && secret), tts: !!ttsProviderFromEnv(), serverNow: Date.now() });
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!llm || !secret) return res.status(503).json({ error: "not-configured" });

  let body: unknown = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { return res.status(400).json({ error: "bad-json" }); } }
  if (!body || typeof body !== "object" || Array.isArray(body)) return res.status(400).json({ error: "bad-body" });
  const b = body as Record<string, unknown>;

  const fwd = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(fwd) ? fwd[0] : fwd ?? "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";
  const user = await userOf(req);
  const key = user ? `u:${user}` : `ip:${ip}`;
  const now = Date.now();

  const fail = async (e: unknown, where: string) => {
    if (e instanceof LlmError && e.kind === "rate-limited") return res.status(429).json({ error: "busy" });
    const msg = e instanceof Error ? e.message : String(e);
    console.error("Tutor failed", where, msg);
    await logServerError({ source: "api/tutor", message: `${where}: ${msg}`.slice(0, 400), stack: e instanceof LlmError ? e.detail : null });
    return res.status(502).json({ error: e instanceof LlmError && e.kind === "timeout" ? "timeout" : "upstream" });
  };

  try {
    switch (b.action) {
      case "start": {
        if ((user ? limits.startUser : limits.startGuest).limited(key, now) || limits.startDay.limited(key, now)) return res.status(429).json({ error: "rate-limited" });
        const v = validateStart(b);
        if (!v.ok) return res.status(v.status).json({ error: v.error });
        const ai = await llm.chat({ system: tutorSystemPrompt(v.value.level, v.value.lang, v.value.name), messages: [{ role: "user", content: introUserPrompt(v.value) }], json: true, temperature: 0.8 });
        const reply = normalizeTurn(extractJson(ai.text), ai.text);
        if (!reply) return res.status(502).json({ error: "empty" });
        // the clock starts when the opening line is ready, so model latency never eats the learner's five minutes
        const startedAt = Date.now();
        const claims = { sid: randomUUID(), sub: user ?? "", lvl: v.value.level, lang: v.value.lang, iat: startedAt, exp: startedAt + SESSION_MS };
        return res.status(200).json({ token: signSession(claims, secret), sessionId: claims.sid, startedAt, deadline: claims.exp, serverNow: Date.now(), reply });
      }
      case "turn": {
        const v = validateTurn(b);
        if (!v.ok) return res.status(v.status).json({ error: v.error });
        const s = verifySession(v.value.token, secret);
        if (!s || (s.sub && s.sub !== (user ?? ""))) return res.status(401).json({ error: "bad-session" });
        if (now > s.exp + TURN_GRACE_MS) return res.status(410).json({ error: "session-over", serverNow: now, deadline: s.exp });
        if (limits.turn.limited(key, now) || limits.perSession.limited(s.sid, now)) return res.status(429).json({ error: "rate-limited" });
        const secondsLeft = Math.max(0, (s.exp - now) / 1000);
        const messages = [...toMessages(v.value.history), { role: "user" as const, content: turnUserPrompt({ ...v.value, secondsLeft }) }];
        const ai = await llm.chat({ system: tutorSystemPrompt(s.lvl, s.lang), messages, json: true, temperature: 0.75 });
        const reply = normalizeTurn(extractJson(ai.text), ai.text);
        if (!reply) return res.status(502).json({ error: "empty" });
        return res.status(200).json({ reply, serverNow: Date.now(), deadline: s.exp });
      }
      case "review": {
        const v = validateReview(b);
        if (!v.ok) return res.status(v.status).json({ error: v.error });
        const s = verifySession(v.value.token, secret);
        if (!s || (s.sub && s.sub !== (user ?? ""))) return res.status(401).json({ error: "bad-session" });
        if (now > s.exp + REVIEW_GRACE_MS) return res.status(410).json({ error: "session-over" });
        if (limits.review.limited(key, now)) return res.status(429).json({ error: "rate-limited" });
        const ai = await llm.chat({ system: reviewSystemPrompt(s.lvl, s.lang), messages: [{ role: "user", content: reviewUserPrompt(v.value) }], json: true, temperature: 0.4, maxTokens: 1400 });
        const review = normalizeReview(extractJson(ai.text), s.lvl);
        if (!review) return res.status(502).json({ error: "empty" });
        return res.status(200).json({ review });
      }
      case "tts": {
        if (!ttsProviderFromEnv()) return res.status(404).json({ error: "no-cloud-voice" });
        const s = verifySession(b.token, secret);
        if (!s || now > s.exp + TURN_GRACE_MS) return res.status(401).json({ error: "bad-session" });
        if (limits.tts.limited(key, now)) return res.status(429).json({ error: "rate-limited" });
        const v = validateTts(b);
        if (!v.ok) return res.status(v.status).json({ error: v.error });
        const speech = await synthesize(v.value.text, v.value.rate);
        if (!speech) return res.status(404).json({ error: "no-cloud-voice" });
        return res.status(200).json(speech);
      }
      default:
        return res.status(400).json({ error: "bad-action" });
    }
  } catch (e) {
    return fail(e, String(b.action));
  }
}
