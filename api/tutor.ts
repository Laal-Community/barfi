// Barfi voice tutor: a Vercel serverless function (Node runtime). The app talks; this asks the configured LLM
// (Gonka and/or Gemini, api/_lib/llm/) with Barfi's teaching prompts (api/_lib/tutor/) and, when configured, a cloud
// voice (api/_lib/tts.ts). All keys stay here; no audio is ever sent to or stored by this function.
//
// GET  /api/tutor → { configured, chat, tts, serverNow }   (chat: Text Barfi works, it needs no session secret)
// POST /api/tutor  (JSON, ≤ 64 KB; Authorization: Bearer <Supabase access token> when signed in)
//   { action: "start", level, lang, name?, recent?, replace? }
//       → 200 { token, sessionId, startedAt, deadline, serverNow, reply }     the server starts the 5-minute clock
//       → 409 { error: "active-session", deadline }                           a live session exists (replace: true ends it)
//   { action: "turn", token, history, text, confidence?, alternatives?, explainIn?, secondsLeft }
//       → 200 { reply, serverNow, deadline, secondsLeft }                     410 { error: "session-over" } after deadline + 15 s
//   { action: "review" | "end", token, history, notes }
//       → 200 { review, source: "model" | "fallback" }                        until deadline + 10 min
//   { action: "tts", token, text, rate } → 200 { provider, mime, audio, words }  (404 when no cloud voice is configured)
//   { action: "tts", ..., stream: true } → 200 audio/pcm;rate=24000 (raw 16-bit mono PCM, sent as it is made;
//       X-Tts-Provider names the voice), or the JSON answer above when the voice for that language can't stream.
//   start with live: true → also { live: { token, model, url, startBy, expiresAt } } and reply: null when a Gemini Live
//       token was minted (Barfi then opens the call over Live); live: null + a normal reply when it could not be.
//   { action: "live", token } → 200 { live }    a fresh Live token for this session (reconnect)  429/503 { error: "live-quota" | "live-unavailable" }
//   { action: "intro", token } → 200 { reply }  the opening line, when a Live call fell back before Barfi spoke
//   { action: "chat", lang: "fa"|"ps"|"en", messages: [{ role: "user"|"barfi", text }] (≤ 10, newest last) }
//       → 200 { reply, quota }   Text Barfi: no session or clock.
//     with stream: true → 200 application/x-ndjson, one JSON object per line as the answer is written:
//       { "t": "<more text>" } …, then { "done": true, "reply": "<the whole cleaned answer>", "quota" } or { "error": kind }
//       (limits, bad input and failures before the first text keep the plain JSON answers above). Nothing of the chat is stored or logged here (owner
//                          rule): errors are logged by kind only, never the text.
//   { action: "quota" } → 200 { plan, call, chat }   the learner's plan; remaining counts for the free plan only
// PLANS (api/_lib/tutor/plans.ts, enforced by public.tutor_quota): every action needs a signed-in learner (401 sign-in).
//   free : 1 call a day (2 min), 5 messages a day (Asia/Kabul days)  → 429 { error: "limit", plan: "free", remaining, resetAt … }
//   Super: 2 calls a day (5 min each), 30 messages per rolling 12 h  → 429 { error: "busy", plan: "super" } (no counts)
//   A call's deadline is its plan length: turns/tts/live tokens are refused after it (+15 s grace for the last turn),
//   and the Gemini Live token expires with it.
// Errors: 400 bad input, 401 { error: "sign-in" | "bad-session" }, 413 too large, 429 { error: "rate-limited" | "busy" }
// (+ Retry-After), 502 { error: "upstream" | "timeout" | "empty" }, 503 { error: "not-configured" | "auth-unavailable" }.
//
// Limits: per learner (Supabase token verified on the server) and per IP; guests get far fewer sessions.
// Env (LLM chain, fastest first; see api/_lib/llm/router.ts): GROQ_*, CF_API_TOKEN + CF_ACCOUNT_ID + CF_MODEL, GONKA_* (gonka.gg),
// GONKA2_* (gonkabroker), GEMINI_API_KEY; TUTOR_PROVIDERS / TUTOR_PROVIDER / TUTOR_HEDGE_MS / TUTOR_AUTO_ORDER; TUTOR_SESSION_SECRET, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_SECRET (optional),
// TUTOR_REQUIRE_SIGNIN (1 = no guests), TUTOR_ALLOWED_ORIGINS, plus the optional TTS vars (api/_lib/tts.ts).
import { randomUUID } from "node:crypto";
import { logServerError } from "./_lib/errlog.js";
import { LlmError, providerFromEnv } from "./_lib/llm/index.js";
import { synthesize, synthesizeStream, ttsLanguages, type TtsLang } from "./_lib/tts.js";
import { AuthVerifier, bearer } from "./_lib/tutor/auth.js";
import { Quotas, publicQuota, type Quota } from "./_lib/tutor/plans.js";
import { openSession } from "./_lib/tutor/store.js";
import { LiveError, liveConfig, mintLiveToken, type LiveGrant } from "./_lib/tutor/live.js";
import {
  ActiveSessions, REVIEW_GRACE_MS, TURN_GRACE_MS, allowedOrigin, checkSession, clientIp, readBody, runIntro,
  runReview, runTurn, sessionSecret, signSession, tutorLimits, validateReview, validateStart, validateTts, validateTurn,
  validateChat, buildChatPrompt, cleanChatReply, type RateLimiter,
} from "./_lib/tutor/engine.js";

interface Req { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } }
interface Res { status(code: number): Res; setHeader(name: string, value: string): void; json(body: unknown): void; end(chunk?: Uint8Array): void; write?(chunk: Uint8Array): boolean; flushHeaders?(): void; headersSent?: boolean }

const limits = tutorLimits();
const active = new ActiveSessions();
const auth = new AuthVerifier();
const quotas = new Quotas();
/** Learners with a Text Barfi answer on the way (one at a time, so parallel requests can't pass the limit together). */
const chatting = new Set<string>();

/** Time each action may spend on the model, across every provider it falls back to (vercel.json gives the function 60 s). */
const BUDGET = { start: 30_000, turn: 30_000, review: 45_000, chat: 25_000 };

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
    res.setHeader("Access-Control-Max-Age", "600");
  }
  if (req.method === "OPTIONS") { res.status(204).end(); return; }

  const llm = providerFromEnv();
  const secret = sessionSecret(process.env);
  const lc = liveConfig(process.env);
  if (req.method === "GET") return res.status(200).json({ configured: !!(llm && secret), chat: !!llm, tts: ttsLanguages().en, voices: ttsLanguages(), live: !!lc, serverNow: Date.now() });
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!llm) return res.status(503).json({ error: "not-configured" });

  const ip = clientIp(req.headers, req.socket?.remoteAddress);
  const over = (l: RateLimiter, key: string, now: number) => {
    if (!l.limited(key, now)) return false;
    res.setHeader("Retry-After", String(Math.max(1, l.retryAfter(key, now))));
    return true;
  };
  if (over(limits.ip, ip, Date.now())) return res.status(429).json({ error: "rate-limited" });

  const body = readBody(req.body);
  if (!body.ok) return res.status(body.status).json({ error: body.error });
  const b = body.value;

  // Every tutor action needs a signed-in learner (owner rule, Dec 2026: free and Super limits are per account; the app
  // asks guests to sign in). The learner's own token is also how the limits are read (public.tutor_quota).
  const caller = await auth.caller(req.headers.authorization);
  if (caller.kind === "invalid") return res.status(401).json({ error: "sign-in" });
  if (caller.kind === "unavailable") return res.status(503).json({ error: "auth-unavailable" });
  if (caller.kind !== "user") return res.status(401).json({ error: "sign-in" });
  const user = caller.id;
  const accessToken = bearer(req.headers.authorization);
  const key = `u:${user}`;
  const logQuota = (where: string) => (detail: string) => { console.warn("[tutor] quota fallback", where, detail.slice(0, 120)); };
  /** 429 for a used-up plan: free gets its numbers (the app offers Super); Super only "busy" (no counter, no limit). */
  const limited = (q: Quota) => {
    res.setHeader("Retry-After", String(Math.max(1, Math.ceil((q.resetAt - Date.now()) / 1000))));
    return res.status(429).json(q.plan === "super" ? { error: "busy", plan: "super" } : { error: "limit", ...publicQuota(q) });
  };

  if (b.action === "quota") {
    const [call, chat] = await Promise.all([quotas.check(user, accessToken, "call", false, logQuota("quota")), quotas.check(user, accessToken, "chat", false)]);
    return res.status(200).json({ plan: call.plan, call: publicQuota(call), chat: publicQuota(chat), serverNow: Date.now() });
  }

  // Text Barfi: no session secret needed. Free: 5 messages a Kabul day; Super: 30 per rolling 12 hours.
  if (b.action === "chat") {
    const v = validateChat(b);
    if (!v.ok) return res.status(v.status).json({ error: v.error });
    if (over(limits.chat, ip, Date.now())) return res.status(429).json({ error: "rate-limited" });
    if (chatting.has(user)) return res.status(429).json({ error: "busy" });
    chatting.add(user);
    try {
      const pre = await quotas.check(user, accessToken, "chat", false, logQuota("chat"));
      if (!pre.ok) return limited(pre);
      const p = buildChatPrompt(v.value);
      const streaming = b.stream === true && typeof res.write === "function";
      let opened = false;
      const line = (o: unknown) => { res.write!(new TextEncoder().encode(`${JSON.stringify(o)}\n`)); };
      const onDelta = streaming ? (piece: string) => {
        if (!opened) {
          opened = true;
          res.status(200);
          res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
          res.setHeader("X-Accel-Buffering", "no");
          res.flushHeaders?.();
        }
        line({ t: piece });
      } : undefined;
      try {
        const r = await llm.chat({ system: p.system, messages: p.messages, temperature: 0.6, maxTokens: 700, timeoutMs: BUDGET.chat, onDelta });
        const reply = cleanChatReply(r.text);
        if (!reply) { if (opened) { line({ error: "empty" }); return res.end(); } return res.status(502).json({ error: "empty" }); }
        // counted only when Barfi answered, so a failed answer never costs a message
        const used = await quotas.check(user, accessToken, "chat", true);
        if (opened) { line({ done: true, reply, quota: publicQuota(used) }); return res.end(); }
        return res.status(200).json({ reply, quota: publicQuota(used) });
      } catch (e) {
        const err = e instanceof LlmError ? e : null;
        const kind = err ? `${err.provider || "llm"} ${err.kind}` : e instanceof Error ? e.name : "unknown";
        if (opened) {
          // part of the answer is already on the learner's screen: say it was cut (no message is counted)
          console.error("Text Barfi stream cut", kind);
          await logServerError({ source: "api/tutor", message: `chat stream: ${kind}`.slice(0, 120), stack: null });
          line({ error: err?.kind === "timeout" ? "timeout" : "upstream" });
          return res.end();
        }
        if (err?.kind === "rate-limited" || err?.kind === "quota") { res.setHeader("Retry-After", "10"); return res.status(429).json({ error: "busy" }); }
        // privacy: only the kind of failure and the provider, never the learner's words, the answer or provider bodies
        console.error("Text Barfi failed", kind);
        await logServerError({ source: "api/tutor", message: `chat: ${kind}`.slice(0, 120), stack: null });
        return res.status(502).json({ error: err?.kind === "timeout" ? "timeout" : err?.kind === "empty" ? "empty" : "upstream" });
      }
    } finally { chatting.delete(user); }
  }
  if (!secret) return res.status(503).json({ error: "not-configured" });

  const now = Date.now();

  /** A Live token, or null after logging only the kind of failure (never the token, never the learner). */
  const mint = async (ctx: Parameters<typeof mintLiveToken>[1], endsAt: number): Promise<LiveGrant | null> => {
    if (!lc) return null;
    try { return await mintLiveToken(lc, ctx, endsAt); }
    catch (e) {
      const kind = e instanceof LiveError ? `${e.kind} ${e.message}` : "unknown";
      console.error("Tutor live token failed", kind.slice(0, 120));
      if (!(e instanceof LiveError) || e.kind !== "quota") await logServerError({ source: "api/tutor", message: `live token: ${kind}`.slice(0, 300) });
      return null;
    }
  };

  const fail = async (e: unknown, where: string) => {
    const err = e instanceof LlmError ? e : null;
    if (err?.kind === "rate-limited") { res.setHeader("Retry-After", "10"); return res.status(429).json({ error: "busy" }); }
    // only what failed and where; never the learner's words or the model's answer
    const msg = (err ? `${err.provider || "llm"} ${err.kind}: ${err.message}` : e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 300);
    console.error("Tutor failed", where, msg);
    await logServerError({ source: "api/tutor", message: `${where}: ${msg}`, stack: err && err.kind !== "empty" ? err.detail.slice(0, 300) : null });
    return res.status(502).json({ error: err?.kind === "timeout" ? "timeout" : err?.kind === "empty" ? "empty" : "upstream" });
  };

  try {
    switch (b.action) {
      case "start": {
        const v = validateStart(b);
        if (!v.ok) return res.status(v.status).json({ error: v.error });
        const live = active.blocking(key, now);
        if (live && !v.value.replace) return res.status(409).json({ error: "active-session", deadline: live.exp, serverNow: now });
        if (over(limits.startUser, key, now) || over(limits.startUserDay, key, now)) return res.status(429).json({ error: "rate-limited" });
        // plan limits: free 1 call a Kabul day (2 minutes), Super 2 (5 minutes each). Restarting a call that is still
        // live (replace) does not cost another call.
        const restart = !!live && v.value.replace;
        const plan = await quotas.check(user, accessToken, "call", false, logQuota("start"));
        if (!plan.ok && !restart) return limited(plan);
        const callMs = plan.callSeconds * 1000;

        const sid = randomUUID();
        // Live call first: the token is minted before the clock starts; Barfi's hello then comes over Live, so no
        // LLM intro is needed. Any failure (quota, 429, unavailable, timeout) falls back to the recorded-turn intro.
        const wantLive = v.value.live && !!lc;
        const grant = wantLive && !over(limits.live, key, now) ? await mint({ level: v.value.level, lang: v.value.lang, name: v.value.name, sessionId: sid }, Date.now() + callMs) : null;
        const intro = grant ? null : await runIntro(llm, { ...v.value, sessionId: sid }, now + BUDGET.start);
        // the clock starts when the opening line is ready, so model latency never eats the learner's five minutes
        let startedAt = Date.now(), deadline = startedAt + callMs;
        const db = await openSession(user, sid, v.value.level, v.value.replace);
        if (db.kind === "conflict") return res.status(409).json({ error: "active-session", deadline: db.endsAt || null, serverNow: Date.now() });
        // the database row says 5 minutes; the plan's length is the real deadline (2 minutes on the free plan)
        if (db.kind === "opened") { startedAt = db.startedAt; deadline = Math.min(db.endsAt, db.startedAt + callMs); }
        if (db.kind === "error") await logServerError({ source: "api/tutor", message: `tutor_open failed: ${db.detail}`.slice(0, 300) });
        const used = restart ? plan : await quotas.check(user, accessToken, "call", true);
        active.open(key, sid, deadline);
        const token = signSession({ sid, sub: user, lvl: v.value.level, lang: v.value.lang, iat: startedAt, exp: deadline }, secret);
        return res.status(200).json({ token, sessionId: sid, startedAt, deadline, serverNow: Date.now(), reply: intro?.value ?? null, live: grant, liveWanted: wantLive, quota: publicQuota(used) });
      }
      case "turn": {
        const v = validateTurn(b);
        if (!v.ok) return res.status(v.status).json({ error: v.error });
        const s = checkSession(v.value.token, secret, user, now, TURN_GRACE_MS);
        if (!s.ok) return res.status(s.status).json({ error: s.error, serverNow: now });
        if (active.replaced(key, s.claims.sid, now)) return res.status(410).json({ error: "session-over", serverNow: now });
        if (over(limits.turn, key, now) || over(limits.perSession, s.claims.sid, now)) return res.status(429).json({ error: "rate-limited" });
        const secondsLeft = Math.max(0, (s.claims.exp - now) / 1000);
        const r = await runTurn(llm, { ...v.value, level: s.claims.lvl, lang: s.claims.lang, sessionId: s.claims.sid, secondsLeft }, now + BUDGET.turn);
        return res.status(200).json({ reply: r.value, serverNow: Date.now(), deadline: s.claims.exp, secondsLeft: Math.max(0, (s.claims.exp - Date.now()) / 1000) });
      }
      case "review":
      case "end": {
        const v = validateReview(b);
        if (!v.ok) return res.status(v.status).json({ error: v.error });
        const s = checkSession(v.value.token, secret, user, now, REVIEW_GRACE_MS);
        if (!s.ok) return res.status(s.status).json({ error: s.error, serverNow: now });
        if (over(limits.review, key, now)) return res.status(429).json({ error: "rate-limited" });
        active.close(key, s.claims.sid);
        const r = await runReview(llm, { level: s.claims.lvl, lang: s.claims.lang, history: v.value.history, notes: v.value.notes }, now + BUDGET.review);
        if (r.error) await logServerError({ source: "api/tutor", message: `review fell back: ${r.error}`.slice(0, 300) });
        return res.status(200).json({ review: r.review, source: r.source });
      }
      case "tts": {
        const lang: TtsLang = b.lang === "fa" || b.lang === "ps" ? b.lang : "en";
        if (!ttsLanguages()[lang]) return res.status(404).json({ error: "no-cloud-voice" });
        const v = validateTts(b);
        if (!v.ok) return res.status(v.status).json({ error: v.error });
        const s = checkSession(v.value.token, secret, user, now, TURN_GRACE_MS);
        if (!s.ok) return res.status(s.status).json({ error: s.error });
        if (over(limits.tts, key, now)) return res.status(429).json({ error: "rate-limited" });
        if (b.stream === true && typeof res.write === "function") {
          const st = await synthesizeStream(v.value.text, v.value.rate, process.env, fetch, lang);
          if (st) {
            res.status(200);
            res.setHeader("Content-Type", `audio/pcm;rate=${st.rate}`);
            res.setHeader("X-Tts-Provider", st.provider);
            if (origin) res.setHeader("Access-Control-Expose-Headers", "X-Tts-Provider");
            res.flushHeaders?.();
            // headers are out: a provider failing mid-line only cuts the audio short (the app speaks what came)
            try { for await (const c of st.body) res.write(c); }
            catch (e) { console.warn("[tts] stream cut:", (e as Error).message.slice(0, 160)); }
            res.end();
            return;
          }
        }
        const speech = await synthesize(v.value.text, v.value.rate, process.env, fetch, lang);
        if (!speech) return res.status(404).json({ error: "no-cloud-voice" });
        return res.status(200).json(speech);
      }
      case "live": {
        if (typeof b.token !== "string" || !b.token) return res.status(400).json({ error: "no-session" });
        const s = checkSession(b.token, secret, user, now, 0);
        if (!s.ok) return res.status(s.status).json({ error: s.error, serverNow: now });
        if (!lc) return res.status(503).json({ error: "live-unavailable" });
        if (over(limits.live, key, now)) return res.status(429).json({ error: "live-quota" });
        const grant = await mint({ level: s.claims.lvl, lang: s.claims.lang, sessionId: s.claims.sid }, s.claims.exp);
        if (!grant) return res.status(503).json({ error: "live-unavailable" });
        return res.status(200).json({ live: grant, serverNow: Date.now() });
      }
      case "intro": {
        if (typeof b.token !== "string" || !b.token) return res.status(400).json({ error: "no-session" });
        const s = checkSession(b.token, secret, user, now, 0);
        if (!s.ok) return res.status(s.status).json({ error: s.error, serverNow: now });
        if (over(limits.intro, key, now)) return res.status(429).json({ error: "rate-limited" });
        const intro = await runIntro(llm, { level: s.claims.lvl, lang: s.claims.lang, name: "", recent: [], sessionId: s.claims.sid }, now + BUDGET.start);
        return res.status(200).json({ reply: intro.value, serverNow: Date.now(), deadline: s.claims.exp });
      }
      default:
        return res.status(400).json({ error: "bad-action" });
    }
  } catch (e) {
    return fail(e, String(b.action).slice(0, 10));
  }
}
