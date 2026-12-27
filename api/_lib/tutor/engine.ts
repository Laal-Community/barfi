// Barfi voice tutor engine: the conversation logic of api/tutor.ts, independent of any provider or HTTP. It builds the
// prompts (prompts.ts), asks an LlmProvider, and turns the answer into the app's shapes (schemas.ts), asking the model
// once to repair an answer that is not valid JSON and once more when it repeats itself. The review always arrives:
// when the model cannot write one, an honest review is built from what the session collected (fallbackReview).
// Also re-exports the tutor's server modules so api/tutor.ts has one import.
import { LlmError, type LlmProvider } from "../llm/index.js";
import type { Correction, Level, PronNote, Review, Turn, TurnReply, UiLang, VocabItem } from "./contract.js";
import { estimateLevel } from "./levels.js";
import { REVIEW_SHAPE, TURN_SHAPE, buildIntroMessages, buildRepairMessages, buildReviewMessages, buildTurnMessages, type Prompt } from "./prompts.js";
import { fallbackReview, parseReview, parseTurn, type Parsed } from "./schemas.js";
import { applyCorrection } from "./corrections.js";

export * from "./contract.js";
export * from "./levels.js";
export * from "./prompts.js";
export * from "./schemas.js";
export * from "./session.js";
export * from "./validate.js";
export * from "./limits.js";
export * from "./chat.js";
export * from "./corrections.js";

export interface AskOptions { temperature: number; maxTokens: number; deadline: number; now?: () => number }
export interface Asked<T> { value: T; provider: string; model: string; calls: number; issues: string[] }

/** Ask, parse, and if the answer is unusable ask once more for a repaired answer (when time allows). */
export async function ask<T>(provider: LlmProvider, prompt: Prompt, parse: (raw: string, final: boolean) => Parsed<T>, shape: string, o: AskOptions): Promise<Asked<T>> {
  const now = o.now ?? Date.now;
  const call = (p: Prompt) => provider.chat({ system: p.system, messages: p.messages, json: true, temperature: o.temperature, maxTokens: o.maxTokens, timeoutMs: Math.max(3000, o.deadline - now()) });
  const first = await call(prompt);
  const canRepair = o.deadline - now() > 6000;
  const p1 = parse(first.text, !canRepair);
  if (p1.ok) return { value: p1.value, provider: first.provider, model: first.model, calls: 1, issues: p1.issues };
  if (!canRepair) throw new LlmError("empty", `unusable answer: ${p1.issues.join("; ")}`, first.text.slice(0, 300), first.provider);
  const second = await call(buildRepairMessages(prompt, first.text, p1.issues, shape));
  const p2 = parse(second.text, true);
  if (p2.ok) return { value: p2.value, provider: second.provider, model: second.model, calls: 2, issues: ["repaired", ...p2.issues] };
  throw new LlmError("empty", `unusable answer after repair: ${p2.issues.join("; ")}`, second.text.slice(0, 300), second.provider);
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();

/** True when Barfi's new line repeats one it already said this session (same words, or the same question). */
export function repeats(say: string, history: Turn[]): boolean {
  const n = norm(say);
  if (!n) return false;
  const q = say.match(/[^.!?]*\?/g)?.map(norm).filter(Boolean) ?? [];
  return history.some((t) => t.role === "barfi" && (norm(t.text) === n || q.some((x) => x.length > 12 && norm(t.text).includes(x))));
}

export interface IntroInput { level: Level; lang: UiLang; name: string; recent: string[]; sessionId: string }

export async function runIntro(provider: LlmProvider, input: IntroInput, deadline: number): Promise<Asked<TurnReply>> {
  const prompt = buildIntroMessages(input);
  const r = await ask(provider, prompt, (raw, final) => parseTurn(raw, { level: input.level, allowPlain: final }), TURN_SHAPE, { temperature: 0.85, maxTokens: 700, deadline });
  return { ...r, value: { ...r.value, correction: null, levelHint: null, mood: r.value.mood === "confused" ? "happy" : r.value.mood } };
}

export interface TurnContext {
  level: Level;
  lang: UiLang;
  sessionId: string;
  history: Turn[];
  text: string;
  confidence: number | null;
  alternatives: string[];
  explainIn: UiLang | null;
  /** From the server's own deadline, never the app's. */
  secondsLeft: number;
}

export async function runTurn(provider: LlmProvider, t: TurnContext, deadline: number, now: () => number = Date.now): Promise<Asked<TurnReply>> {
  const prompt = buildTurnMessages(t);
  const parse = (raw: string, final: boolean) => parseTurn(raw, { level: t.level, allowPlain: final });
  let r = await ask(provider, prompt, parse, TURN_SHAPE, { temperature: 0.75, maxTokens: 700, deadline, now });
  if (repeats(r.value.say, t.history) && deadline - now() > 6000) {
    const retry: Prompt = { system: prompt.system, messages: [...prompt.messages, { role: "assistant", content: JSON.stringify({ say: r.value.say }) }, { role: "user", content: "You already said that earlier in this session. Say something new: react to the learner and ask a different question. Same JSON shape." }] };
    try {
      const again = await ask(provider, retry, parse, TURN_SHAPE, { temperature: 0.95, maxTokens: 700, deadline, now });
      if (!repeats(again.value.say, t.history)) r = { ...again, calls: r.calls + again.calls, issues: ["de-repeated", ...again.issues] };
    } catch { /* keep the first answer */ }
  }
  let value = r.value;
  if (!value.levelHint) {
    const learner = [...t.history.filter((h) => h.role === "learner").map((h) => h.text), t.text].filter(Boolean);
    if (learner.length >= 3) value = { ...value, levelHint: estimateLevel(learner) };
  }
  if (t.explainIn && !value.explain) r.issues.push("asked for an explanation but none came");
  // big mistakes are corrected out loud with one retry, small slips are not (corrections.ts)
  value = applyCorrection(value, { history: t.history, confidence: t.confidence, secondsLeft: t.secondsLeft });
  if (value.retry) r.issues.push("big mistake corrected out loud");
  return { ...r, value };
}

export interface ReviewContext {
  level: Level;
  lang: UiLang;
  history: Turn[];
  notes: Correction[];
  vocab?: VocabItem[];
  pronunciation?: PronNote[];
}

/** The end-of-session review. Never fails: on any model problem it returns fallbackReview() with source "fallback". */
export async function runReview(provider: LlmProvider | null, r: ReviewContext, deadline: number): Promise<{ review: Review; source: "model" | "fallback"; provider?: string; error?: string }> {
  const learnerSpoke = r.history.some((h) => h.role === "learner");
  if (!provider || !learnerSpoke) return { review: fallbackReview(r), source: "fallback" };
  try {
    const out = await ask(provider, buildReviewMessages(r), (raw) => parseReview(raw, r.level), REVIEW_SHAPE, { temperature: 0.4, maxTokens: 1400, deadline });
    const review = out.value;
    // keep corrections Barfi actually gave during the session when the model left them out
    const corrections = review.corrections.length ? review.corrections : r.notes.slice(0, 5);
    return { review: { ...review, corrections }, source: "model", provider: out.provider };
  } catch (e) {
    return { review: fallbackReview(r), source: "fallback", error: e instanceof Error ? e.message : String(e) };
  }
}
