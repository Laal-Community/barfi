// Barfi voice tutor engine: the pure server-side pieces of api/tutor.ts (no network), so they can be tested.
// STARTER implementation by the lead; Agent 2 (tutor-ai) owns prompts/engine, Agent 7 (tutor-backend) validation/limits.
//   * the session rules (five minutes, server-stamped), the signed session token
//   * request validation (every field checked and cut to size)
//   * the prompts (one for a conversation turn, one for the end-of-session review)
//   * normalising what the model answers into the shapes the app expects (never trusting its JSON)
//   * a small per-key rate limiter
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { LEVELS, MOODS, SESSION_MS, type Correction, type Level, type Mood, type PronNote, type Review, type Turn, type TurnReply, type UiLang, type VocabItem } from "./contract.js";
export * from "./contract.js";

type Env = Record<string, string | undefined>;

/** Turns are still answered this long after the deadline (a reply already on its way), the review a bit longer. */
export const TURN_GRACE_MS = 15_000;
export const REVIEW_GRACE_MS = 10 * 60_000;
export const MAX_UTTERANCE = 600;
export const MAX_HISTORY = 30;
export const MAX_HISTORY_CHARS = 12_000;

// ---------------------------------------------------------------------------------------------------------------
// Session token: the server's own record of when a session started. Signed (HMAC-SHA256) so the app cannot move the
// start or the deadline; turns after the deadline are refused. No database needed for the check.

export interface SessionClaims { sid: string; sub: string; lvl: Level; lang: UiLang; iat: number; exp: number }

export function sessionSecret(env: Env): string | null {
  const own = (env.TUTOR_SESSION_SECRET ?? "").trim();
  if (own) return own;
  // Without its own secret the token is keyed from the LLM key (never sent anywhere, only hashed).
  const base = (env.GONKA_API_KEY ?? "").trim() || (env.GEMINI_API_KEY ?? "").trim();
  return base ? createHash("sha256").update(`barfi-tutor-session:${base}`).digest("hex") : null;
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const fromB64url = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");

export function signSession(c: SessionClaims, secret: string): string {
  const body = b64url(JSON.stringify(c));
  const sig = b64url(createHmac("sha256", secret).update(body).digest());
  return `${body}.${sig}`;
}

export function verifySession(token: unknown, secret: string): SessionClaims | null {
  if (typeof token !== "string" || token.length > 1000) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = createHmac("sha256", secret).update(body).digest();
  const got = fromB64url(sig);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const c = JSON.parse(fromB64url(body).toString("utf8")) as SessionClaims;
    if (typeof c.sid !== "string" || typeof c.iat !== "number" || typeof c.exp !== "number" || !LEVELS.includes(c.lvl)) return null;
    return c;
  } catch { return null; }
}

// ---------------------------------------------------------------------------------------------------------------
// Validation

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max).trim() : "");
export const asLevel = (v: unknown, dflt: Level = "beginner"): Level => (LEVELS.includes(v as Level) ? (v as Level) : dflt);
export const asLang = (v: unknown): UiLang => (v === "ps" ? "ps" : "fa");

export type Valid<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

export interface StartInput { level: Level; lang: UiLang; name: string; recent: string[] }
export function validateStart(b: Record<string, unknown>): Valid<StartInput> {
  const recent = Array.isArray(b.recent) ? b.recent.slice(0, 8).map((x) => str(x, 60)).filter(Boolean) : [];
  return { ok: true, value: { level: asLevel(b.level), lang: asLang(b.lang), name: str(b.name, 40), recent } };
}

export interface TurnInput {
  token: string;
  history: Turn[];
  /** The learner's latest line (typed or recognised). Empty for "explain the last thing" requests. */
  text: string;
  /** Recognition confidence 0–1 when the line was spoken (null when typed). */
  confidence: number | null;
  /** Other things the recogniser thought it heard (helps guess mispronounced words). */
  alternatives: string[];
  /** "fa" or "ps": explain the last point in Dari or Pashto. */
  explainIn: UiLang | null;
  /** Seconds left in the session, as the app sees it (the server uses its own deadline for refusing). */
  secondsLeft: number;
}

export function cleanHistory(v: unknown): Turn[] {
  if (!Array.isArray(v)) return [];
  const turns = v.slice(-MAX_HISTORY).map((m) => {
    const x = (m ?? {}) as { role?: unknown; text?: unknown };
    return { role: x.role === "barfi" ? "barfi" as const : "learner" as const, text: str(x.text, 1500) };
  }).filter((m) => m.text);
  let total = 0;
  return turns.reverse().filter((m) => (total += m.text.length) <= MAX_HISTORY_CHARS).reverse();
}

export function validateTurn(b: Record<string, unknown>): Valid<TurnInput> {
  if (typeof b.token !== "string" || !b.token) return { ok: false, status: 400, error: "no-session" };
  const rawText = typeof b.text === "string" ? b.text : "";
  if (rawText.length > MAX_UTTERANCE * 2) return { ok: false, status: 413, error: "too-long" };
  const text = str(rawText, MAX_UTTERANCE);
  const explainIn = b.explainIn === "fa" || b.explainIn === "ps" ? b.explainIn : null;
  if (!text && !explainIn) return { ok: false, status: 400, error: "empty" };
  const c = typeof b.confidence === "number" && Number.isFinite(b.confidence) ? Math.max(0, Math.min(1, b.confidence)) : null;
  const alternatives = Array.isArray(b.alternatives) ? b.alternatives.slice(0, 4).map((x) => str(x, MAX_UTTERANCE)).filter(Boolean) : [];
  const secondsLeft = Math.max(0, Math.min(SESSION_MS / 1000, Number(b.secondsLeft) || 0));
  return { ok: true, value: { token: b.token, history: cleanHistory(b.history), text, confidence: c, alternatives, explainIn, secondsLeft } };
}

export interface ReviewInput { token: string; history: Turn[]; notes: Correction[] }
export function validateReview(b: Record<string, unknown>): Valid<ReviewInput> {
  if (typeof b.token !== "string" || !b.token) return { ok: false, status: 400, error: "no-session" };
  const notes = Array.isArray(b.notes) ? b.notes.slice(0, 20).map(asCorrection).filter((x): x is Correction => !!x) : [];
  return { ok: true, value: { token: b.token, history: cleanHistory(b.history), notes } };
}

export interface TtsInput { text: string; rate: number }
export function validateTts(b: Record<string, unknown>): Valid<TtsInput> {
  const text = str(b.text, 700);
  if (!text) return { ok: false, status: 400, error: "empty" };
  const rate = Math.max(0.6, Math.min(1.3, Number(b.rate) || 1));
  return { ok: true, value: { text, rate } };
}

// ---------------------------------------------------------------------------------------------------------------
// Prompts

const LANG_NAME: Record<UiLang, string> = { fa: "Dari (Afghan Persian; Afghan words such as «تشکر», «مکتب»)", ps: "Pashto" };
const LEVEL_STYLE: Record<Level, string> = {
  beginner: "Beginner (A1–A2): very short sentences (5–9 words), the 1000 most common words, present tense mostly, one question at a time. Speak slowly and clearly.",
  intermediate: "Intermediate (B1–B2): natural everyday sentences (up to ~15 words), common idioms explained by context, past and future tenses.",
  advanced: "Advanced (C1): natural, rich English, varied structures and idioms, push for precise and nuanced answers.",
};

export function tutorSystemPrompt(lvl: Level, lang: UiLang, name = ""): string {
  return [
    `You are Barfi, a warm, playful snow-leopard English teacher in the Barfi learning app for learners in Afghanistan. You are having a live SPOKEN conversation: everything in "say" will be read aloud by a text-to-speech voice.`,
    `Learner level: ${LEVEL_STYLE[lvl]}${name ? ` The learner's name is ${name}.` : ""}`,
    "Teaching rules:",
    "- Teach English. Keep \"say\" short: 1–3 sentences, at most ~45 words. Always end with ONE natural follow-up question or a tiny task (repeat a phrase, make a sentence with a word) so the learner keeps speaking.",
    "- Talk about everyday topics (family, food, school, work, the bazaar, weather, hobbies, travel inside Afghanistan, dreams). Vary topics and wording; never repeat the same question or praise phrase twice in a session.",
    "- If the learner's last line had a real mistake (grammar, word choice, sentence structure, or a word the speech recogniser clearly misheard because of pronunciation), give ONE correction: in \"say\" kindly model the better sentence (\"You can say: ...\"), and fill \"correction\". Ignore tiny slips that don't block meaning. Never correct more than one thing per turn. Never shame.",
    "- Praise real progress briefly and specifically (not generic \"Great job!\" every time).",
    "- Add up to 2 useful new words to \"vocab\" when you used or taught one, with a short meaning in the learner's language.",
    "- \"pronunciation\": only when the recognised text suggests a likely pronunciation problem (a near-miss word, low confidence); give a simple tip (e.g. the 'th' in 'think': tongue between teeth). Otherwise [].",
    `- Explanations in the learner's language: when the learner asks for an explanation in Dari or Pashto (or explainIn is set), or is clearly lost, put a short, friendly explanation in "explain" written in ${LANG_NAME[lang]} (or the language asked for), right-to-left, keeping English words in Latin letters. Keep "say" in English.`,
    "- No emojis, no markdown, no lists in \"say\" (it is spoken). Use plain punctuation.",
    "- Stay on language learning. Politely steer away from harmful, adult, political or unrelated requests. Never claim to be human.",
    "- When the session is almost over (secondsLeft under 40), wrap up warmly: no new topic, a one-line recap and a goodbye.",
    "Answer with ONE JSON object and nothing else:",
    `{"say": string, "explain": string|null, "correction": {"said": string, "better": string, "why": string (in ${lang === "ps" ? "Pashto" : "Dari"}), "kind": "grammar"|"vocabulary"|"pronunciation"|"structure"}|null, "vocab": [{"word": string, "meaning": string, "example": string}], "pronunciation": [{"word": string, "tip": string}], "mood": "happy"|"encourage"|"confused"|"thinking"|"neutral", "levelHint": "beginner"|"intermediate"|"advanced"|null}`,
  ].join("\n");
}

export function introUserPrompt(input: StartInput): string {
  return [
    "Start the 5-minute speaking session now.",
    "Greet the learner warmly in English as Barfi (one short line), say you will chat in English for five minutes and that they can ask for help in Dari or Pashto any time, then ask one easy opening question that fits their level.",
    input.recent.length ? `Recently learned words you may reuse naturally: ${input.recent.join(", ")}.` : "",
  ].filter(Boolean).join(" ");
}

export function turnUserPrompt(t: TurnInput): string {
  const meta: string[] = [`secondsLeft=${Math.round(t.secondsLeft)}`];
  if (t.confidence !== null) meta.push(`speechConfidence=${t.confidence.toFixed(2)}`);
  if (t.alternatives.length) meta.push(`recogniserAlternatives=${JSON.stringify(t.alternatives)}`);
  if (t.explainIn) meta.push(`explainIn=${t.explainIn === "ps" ? "Pashto" : "Dari"}`);
  const line = t.text ? `Learner said: ${JSON.stringify(t.text)}` : `The learner asked you to explain your last point in ${t.explainIn === "ps" ? "Pashto" : "Dari"}.`;
  return `${line}\n[${meta.join(" ")}]`;
}

export function reviewSystemPrompt(lvl: Level, lang: UiLang): string {
  return [
    `You are Barfi, an English teacher. Write the end-of-session review of a 5-minute spoken English practice with a ${lvl} learner. Everything the learner reads is in ${LANG_NAME[lang]}, except English words, phrases and corrected sentences, which stay in English (Latin letters).`,
    "Be warm, specific and honest. Base everything only on the transcript; do not invent mistakes or words that were not there.",
    "Answer with ONE JSON object and nothing else:",
    `{"summary": string (2 sentences, ${lang === "ps" ? "Pashto" : "Dari"}), "wentWell": [string] (2–3 specific points), "corrections": [{"said": string, "better": string, "why": string, "kind": "grammar"|"vocabulary"|"pronunciation"|"structure"}] (the most important, max 5), "vocab": [{"word": string, "meaning": string, "example": string}] (new or useful words from the session, max 8), "pronunciation": [{"word": string, "tip": string}] (only when the transcript shows likely pronunciation trouble; recognised text is not audio, so phrase tips gently), "nextPractice": string (one concrete suggestion for next session), "score": integer 0-100 (fluency, accuracy, effort; be encouraging but fair), "suggestedLevel": "beginner"|"intermediate"|"advanced"}`,
  ].join("\n");
}

export function reviewUserPrompt(r: ReviewInput): string {
  const lines = r.history.map((t) => `${t.role === "barfi" ? "Barfi" : "Learner"}: ${t.text}`).join("\n");
  const notes = r.notes.length ? `\nCorrections already given during the session: ${JSON.stringify(r.notes)}` : "";
  return `Transcript:\n${lines || "(the learner did not speak)"}${notes}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Normalising model output

function asCorrection(v: unknown): Correction | null {
  const x = (v ?? {}) as Record<string, unknown>;
  const said = str(x.said, 300), better = str(x.better, 300);
  if (!said || !better || said.toLowerCase() === better.toLowerCase()) return null;
  const kind = ["grammar", "vocabulary", "pronunciation", "structure"].includes(x.kind as string) ? (x.kind as Correction["kind"]) : "grammar";
  return { said, better, why: str(x.why, 400), kind };
}
const asVocab = (v: unknown): VocabItem | null => {
  const x = (v ?? {}) as Record<string, unknown>;
  const word = str(x.word, 60), meaning = str(x.meaning, 160);
  if (!word) return null;
  const example = str(x.example, 200);
  return example ? { word, meaning, example } : { word, meaning };
};
const asPron = (v: unknown): PronNote | null => {
  const x = (v ?? {}) as Record<string, unknown>;
  const word = str(x.word, 60), tip = str(x.tip, 240);
  return word && tip ? { word, tip } : null;
};
const list = <T>(v: unknown, f: (x: unknown) => T | null, max: number): T[] => (Array.isArray(v) ? v.map(f).filter((x): x is T => !!x).slice(0, max) : []);

/** Spoken text must be plain: no markdown, emojis or stage directions, which a TTS voice would read out. */
export function speakable(s: string): string {
  return s
    .replace(/[*_`#>~]/g, "")
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
    .replace(/\((?:laughs?|smiles?|giggles?)\)/gi, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeTurn(raw: unknown, fallbackText = ""): TurnReply | null {
  const x = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  // A model that ignored the JSON instruction: speak its text as is (still useful), with nothing else.
  const say = speakable(str(x ? x.say : fallbackText, 600));
  if (!say) return null;
  return {
    say,
    explain: x ? str(x.explain, 1200) || null : null,
    correction: x ? asCorrection(x.correction) : null,
    vocab: x ? list(x.vocab, asVocab, 3) : [],
    pronunciation: x ? list(x.pronunciation, asPron, 2) : [],
    mood: x && MOODS.includes(x.mood as Mood) ? (x.mood as Mood) : "neutral",
    levelHint: x && LEVELS.includes(x.levelHint as Level) ? (x.levelHint as Level) : null,
  };
}

export function normalizeReview(raw: unknown, lvl: Level): Review | null {
  const x = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  if (!x) return null;
  const summary = str(x.summary, 600);
  if (!summary) return null;
  const score = Math.round(Math.max(0, Math.min(100, Number(x.score) || 0)));
  return {
    summary,
    wentWell: Array.isArray(x.wentWell) ? x.wentWell.map((w) => str(w, 240)).filter(Boolean).slice(0, 4) : [],
    corrections: list(x.corrections, asCorrection, 6),
    vocab: list(x.vocab, asVocab, 10),
    pronunciation: list(x.pronunciation, asPron, 5),
    nextPractice: str(x.nextPractice, 400),
    score,
    suggestedLevel: asLevel(x.suggestedLevel, lvl),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Rate limiting (memory per function instance: a speed bump against abuse, not a guarantee)

export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private max: number, private windowMs: number) {}
  /** True when `key` is over its limit (the hit is not counted then). */
  limited(key: string, now = Date.now()): boolean {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.max) { this.hits.set(key, list); return true; }
    list.push(now); this.hits.set(key, list);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (!v.some((t) => now - t < this.windowMs)) this.hits.delete(k);
    return false;
  }
}

/** Origins allowed to call the tutor from a browser: the site itself (same origin), the Android app (https://localhost) and local dev. */
export function allowedOrigin(origin: string | undefined, env: Env): string | null {
  if (!origin) return null;
  const extra = (env.TUTOR_ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const ok = ["https://localhost", "http://localhost", "capacitor://localhost", "https://barfiaf.vercel.app", ...extra];
  if (ok.includes(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return origin;
  if (/^https:\/\/barfi[a-z0-9-]*\.vercel\.app$/.test(origin)) return origin;
  return null;
}
