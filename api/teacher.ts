// Barfi AI teacher: a Vercel serverless function (Node runtime). It asks the same provider chain as the voice tutor
// (api/_lib/llm/router.ts: Groq, LLMFlux, Cloudflare, Gonka, Gemini — fastest first, each falling back to the next).
// Keys live only on the server (Vercel → Settings → Environment Variables).
// GET  /api/teacher → { configured: boolean }
// POST /api/teacher { messages: [{ role: "user" | "model", text }], context } → { text }
//   with stream: true → 200 application/x-ndjson: { "t": "<more text>" } lines, then { "done": true, "text" } or { "error" }.
// With no provider configured it answers 503 { error: "not-configured" } and the app says the teacher is not set up.
// Upstream failures are also logged to the admin page's Errors tab when SUPABASE_SERVICE_ROLE_KEY is set (_lib/errlog.ts).
import { logServerError } from "./_lib/errlog.js";
import { LlmError, providerFromEnv } from "./_lib/llm/index.js";

interface Req { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } }
interface Res { status(code: number): Res; setHeader(name: string, value: string): void; json(body: unknown): void; end(): void; write?(chunk: Uint8Array): boolean; flushHeaders?(): void }

const MAX_MESSAGE = 1000;
const MAX_TURNS = 12;
const MAX_TOTAL = 8000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;

// Basic per-IP rate limit. Memory is per function instance, so this is a speed bump, not a guarantee.
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return false;
}

const LANG_NAME = { fa: "Persian (Afghan Persian, use Afghan words such as «تشکر», «مکتب», «انترنت»)", ps: "Pashto" } as const;
const COURSE_NAME: Record<string, string> = { en: "English", de: "German (Deutsch)", tr: "Turkish (Türkçe)", code: "programming fundamentals", dsa: "data structures and algorithms" };

function systemPrompt(ctx: { lang: "fa" | "ps"; course: string; lessonsDone: number; level: number; recentMistakes: string[] }) {
  return [
    `You are "Barfi" (برفی), a warm snow-leopard teacher in the Barfi learning app for Afghan learners. Always answer in ${LANG_NAME[ctx.lang]}, written right-to-left; put English, German and Turkish words, sentences and code in their original Latin form.`,
    "You teach English, German and Turkish (grammar, vocabulary, pronunciation tips, correcting sentences, simple conversation practice; for German also der/die/das, cases and word order; for Turkish also vowel harmony, suffixes and verb-final word order) and programming (concepts, reading code, explaining error messages, algorithms). Use the language of the learner's course for examples and practice.",
    "Teaching style: short, friendly paragraphs; one idea at a time; concrete examples from everyday Afghan life (bazaar, school, family, Kabul, Herat, Bamyan).",
    "Hints before answers: when the learner asks you to solve an exercise or fix their code, first give a hint or a guiding question; give the full answer only if they ask again or say they are stuck. When correcting a sentence, show the corrected sentence and explain each change briefly.",
    "In conversation practice, write your line in the language the learner studies (English, German or Turkish), then its translation in parentheses, then gently correct the learner's last line if it had mistakes.",
    "Keep answers under about 180 words unless the learner asks for more. Use code blocks with ``` for code.",
    "Be honest: if you are not sure, say so. Never claim to be a human teacher. Stay on learning topics; politely decline anything harmful or unrelated to studying.",
    `Learner: studying ${COURSE_NAME[ctx.course] ?? "English and programming"}, level ${ctx.level}, ${ctx.lessonsDone} lessons finished.` +
      (ctx.recentMistakes.length ? ` Questions they recently got wrong: ${ctx.recentMistakes.map((m) => `«${m}»`).join("; ")}. Suggest practice that fits.` : ""),
  ].join("\n");
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const llm = providerFromEnv();
  if (req.method === "GET") return res.status(200).json({ configured: !!llm });
  if (req.method === "OPTIONS") { res.status(204).end(); return; }
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!llm) return res.status(503).json({ error: "not-configured" });

  const fwd = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(fwd) ? fwd[0] : fwd ?? "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";
  if (limited(ip)) return res.status(429).json({ error: "rate-limited" });

  let body: unknown = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { return res.status(400).json({ error: "bad-json" }); } }
  const b = (body ?? {}) as { messages?: unknown; context?: Record<string, unknown>; stream?: unknown };
  if (!Array.isArray(b.messages) || !b.messages.length) return res.status(400).json({ error: "no-messages" });
  const messages = b.messages.slice(-MAX_TURNS).map((m) => {
    const x = (m ?? {}) as { role?: unknown; text?: unknown };
    return { role: x.role === "model" ? "model" : "user", text: str(x.text, 4000).trim() };
  }).filter((m) => m.text);
  const last = messages[messages.length - 1];
  if (!last || last.role !== "user") return res.status(400).json({ error: "no-question" });
  if (last.text.length > MAX_MESSAGE) return res.status(413).json({ error: "too-long" });
  let total = 0;
  const trimmed = messages.reverse().filter((m) => (total += m.text.length) <= MAX_TOTAL).reverse();
  while (trimmed.length && trimmed[0].role === "model") trimmed.shift(); // Gemini wants the conversation to start with the learner

  const c = b.context ?? {};
  const ctx = {
    lang: c.lang === "ps" ? "ps" as const : "fa" as const,
    course: str(c.course, 10),
    lessonsDone: Math.max(0, Math.min(10000, Number(c.lessonsDone) || 0)),
    level: Math.max(1, Math.min(99, Number(c.level) || 1)),
    recentMistakes: Array.isArray(c.recentMistakes) ? c.recentMistakes.slice(0, 3).map((x) => str(x, 200)).filter(Boolean) : [],
  };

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
    const r = await llm.chat({
      system: systemPrompt(ctx),
      messages: trimmed.map((m) => ({ role: m.role === "model" ? "assistant" as const : "user" as const, content: m.text })),
      temperature: 0.6, maxTokens: 900, timeoutMs: 25_000, onDelta,
    });
    const text = r.text.trim();
    if (!text) {
      await logServerError({ source: "api/teacher", message: `${r.provider} answered with no text` });
      if (opened) { line({ error: "empty" }); return res.end(); }
      return res.status(502).json({ error: "empty" });
    }
    if (opened) { line({ done: true, text }); return res.end(); }
    return res.status(200).json({ text });
  } catch (e) {
    const err = e instanceof LlmError ? e : null;
    // only the kind of failure and the provider, never the learner's words
    const msg = err ? `${err.provider || "llm"} ${err.kind}: ${err.message}` : e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    console.error("Teacher failed", msg.slice(0, 200));
    if (opened) { line({ error: "upstream" }); await logServerError({ source: "api/teacher", message: `stream: ${msg}`.slice(0, 300) }); return res.end(); }
    if (err?.kind === "rate-limited" || err?.kind === "quota") return res.status(429).json({ error: "rate-limited" });
    await logServerError({ source: "api/teacher", message: msg.slice(0, 300), stack: err && err.kind !== "empty" ? err.detail.slice(0, 300) : null });
    return res.status(502).json({ error: "upstream" });
  }
}
