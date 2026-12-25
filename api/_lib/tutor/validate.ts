// Request validation for api/tutor.ts: every field is type-checked and cut to size; anything else in the body is
// ignored. Nothing from the client is trusted for time (the server's own deadline decides) or identity.
import { LEVELS, SESSION_MS, type Correction, type Level, type Turn, type UiLang } from "./contract.js";
import { asCorrection, clean } from "./schemas.js";

export const MAX_BODY_BYTES = 64 * 1024;
export const MAX_UTTERANCE = 600;
export const MAX_HISTORY = 30;
export const MAX_HISTORY_CHARS = 12_000;
export const MAX_TURN_TEXT = 1500;

export type Valid<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

export const asLevel = (v: unknown, dflt: Level = "beginner"): Level => (LEVELS.includes(v as Level) ? (v as Level) : dflt);
export const asLang = (v: unknown): UiLang => (v === "ps" ? "ps" : "fa");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The JSON body as an object, or the error to answer. Bodies over MAX_BODY_BYTES are refused. */
export function readBody(body: unknown): Valid<Record<string, unknown>> {
  let b = body;
  if (typeof b === "string") {
    if (b.length > MAX_BODY_BYTES) return { ok: false, status: 413, error: "too-large" };
    try { b = JSON.parse(b); } catch { return { ok: false, status: 400, error: "bad-json" }; }
  } else if (b && typeof b === "object") {
    try { if (JSON.stringify(b).length > MAX_BODY_BYTES) return { ok: false, status: 413, error: "too-large" }; } catch { return { ok: false, status: 400, error: "bad-body" }; }
  }
  if (!b || typeof b !== "object" || Array.isArray(b)) return { ok: false, status: 400, error: "bad-body" };
  return { ok: true, value: b as Record<string, unknown> };
}

export interface StartInput { level: Level; lang: UiLang; name: string; recent: string[]; replace: boolean; live: boolean }
export function validateStart(b: Record<string, unknown>): Valid<StartInput> {
  if (b.level !== undefined && !LEVELS.includes(b.level as Level)) return { ok: false, status: 400, error: "bad-level" };
  // names are only letters, spaces, dots and dashes (it goes into the prompt)
  const name = clean(b.name, 40).replace(/[^\p{L}\p{M} .'-]/gu, "").trim();
  const recent = Array.isArray(b.recent) ? b.recent.slice(0, 8).map((x) => clean(x, 40).replace(/[^a-zA-Z '-]/g, "").trim()).filter(Boolean) : [];
  return { ok: true, value: { level: asLevel(b.level), lang: asLang(b.lang), name, recent, replace: b.replace === true, live: b.live === true } };
}

export function cleanHistory(v: unknown): Turn[] {
  if (!Array.isArray(v)) return [];
  const turns = v.slice(-MAX_HISTORY).map((m) => {
    const x = (m ?? {}) as { role?: unknown; text?: unknown };
    return { role: x.role === "barfi" ? "barfi" as const : "learner" as const, text: clean(x.text, MAX_TURN_TEXT) };
  }).filter((m) => m.text);
  let total = 0;
  return turns.reverse().filter((m) => (total += m.text.length) <= MAX_HISTORY_CHARS).reverse();
}

export interface TurnInput {
  token: string;
  history: Turn[];
  text: string;
  confidence: number | null;
  alternatives: string[];
  explainIn: UiLang | null;
  secondsLeft: number;
}
export function validateTurn(b: Record<string, unknown>): Valid<TurnInput> {
  if (typeof b.token !== "string" || !b.token) return { ok: false, status: 400, error: "no-session" };
  const rawText = typeof b.text === "string" ? b.text : "";
  if (rawText.length > MAX_UTTERANCE * 2) return { ok: false, status: 413, error: "too-long" };
  const text = clean(rawText, MAX_UTTERANCE);
  const explainIn = b.explainIn === "fa" || b.explainIn === "ps" ? b.explainIn : null;
  if (!text && !explainIn) return { ok: false, status: 400, error: "empty" };
  if (b.history !== undefined && !Array.isArray(b.history)) return { ok: false, status: 400, error: "bad-history" };
  const c = typeof b.confidence === "number" && Number.isFinite(b.confidence) ? Math.max(0, Math.min(1, b.confidence)) : null;
  const alternatives = Array.isArray(b.alternatives) ? b.alternatives.slice(0, 4).map((x) => clean(x, MAX_UTTERANCE)).filter(Boolean) : [];
  const secondsLeft = Math.max(0, Math.min(SESSION_MS / 1000, Number(b.secondsLeft) || 0));
  return { ok: true, value: { token: b.token, history: cleanHistory(b.history), text, confidence: c, alternatives, explainIn, secondsLeft } };
}

export interface ReviewInput { token: string; history: Turn[]; notes: Correction[] }
export function validateReview(b: Record<string, unknown>): Valid<ReviewInput> {
  if (typeof b.token !== "string" || !b.token) return { ok: false, status: 400, error: "no-session" };
  if (b.history !== undefined && !Array.isArray(b.history)) return { ok: false, status: 400, error: "bad-history" };
  const notes = Array.isArray(b.notes) ? b.notes.slice(0, 20).map(asCorrection).filter((x): x is Correction => !!x) : [];
  return { ok: true, value: { token: b.token, history: cleanHistory(b.history), notes } };
}

export interface TtsInput { token: string; text: string; rate: number }
export function validateTts(b: Record<string, unknown>): Valid<TtsInput> {
  if (typeof b.token !== "string" || !b.token) return { ok: false, status: 400, error: "no-session" };
  const text = clean(b.text, 700);
  if (!text) return { ok: false, status: 400, error: "empty" };
  const rate = Math.max(0.6, Math.min(1.3, Number(b.rate) || 1));
  return { ok: true, value: { token: b.token, text, rate } };
}

export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
