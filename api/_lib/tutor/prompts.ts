// Barfi's teaching prompts (provider-agnostic, pure). Barfi is a warm snow-leopard English teacher in a live SPOKEN
// conversation: replies are 1–3 short sentences that a voice reads aloud, English first, explanations in Dari or
// Pashto only when the learner asks (or is clearly lost), one gentle correction per turn, always a follow-up question.
// Honest that it is an AI. Dari wording is Afghan Dari (تشکر، مکتب، صنف), not Iranian Persian. Pashto output comes from
// the model; its quality should be checked by a native speaker (see docs/tutor-architecture.md).
import type { Correction, Level, Turn, UiLang } from "./contract.js";
import { TOPICS, profile, seeded } from "./levels.js";

export interface PromptMessage { role: "user" | "assistant"; content: string }
export interface Prompt { system: string; messages: PromptMessage[] }

export const LANG_NAME: Record<UiLang, string> = {
  fa: "Dari (Afghan Persian). Use Afghan Dari words and spelling, e.g. «تشکر» not «مرسی», «مکتب» not «مدرسه», «صنف» not «کلاس درس», «کتابچه» not «دفتر», «بسیار» or «زیاد»; never Iranian slang",
  ps: "Pashto (Afghan Pashto, clear standard Kandahar/Kabul usage)",
};
const LANG_SHORT: Record<UiLang, string> = { fa: "Dari", ps: "Pashto" };

/** JSON shape of one turn, as the model must answer it (mirrors TurnReply in contract.ts). */
export const TURN_SHAPE = `{"say": string, "explain": string|null, "explainTts": string|null, "correction": {"said": string, "better": string, "why": string, "kind": "grammar"|"vocabulary"|"pronunciation"|"structure"}|null, "vocab": [{"word": string, "meaning": string, "example": string}], "pronunciation": [{"word": string, "tip": string}], "mood": "happy"|"encourage"|"confused"|"thinking"|"neutral", "levelHint": "beginner"|"intermediate"|"advanced"|null}`;

/** JSON shape of the end-of-session review (mirrors Review in contract.ts). */
export const REVIEW_SHAPE = `{"summary": string, "wentWell": [string], "corrections": [{"said": string, "better": string, "why": string, "kind": "grammar"|"vocabulary"|"pronunciation"|"structure"}], "vocab": [{"word": string, "meaning": string, "example": string}], "pronunciation": [{"word": string, "tip": string}], "nextPractice": string, "score": integer, "suggestedLevel": "beginner"|"intermediate"|"advanced"}`;

// ---------------------------------------------------------------------------------------------------------------
// Reading the learner's line

const ASK_DARI = /(\bin\s+(dari|farsi|persian)\b|\b(dari|farsi|persian)\s+(please|pls)\b|به\s*دری|دری\s*بگو|فارسی|به\s*زبان\s*دری|دری\s*توضیح)/i;
const ASK_PASHTO = /(\bin\s+(pashto|pashtu|pukhto)\b|\b(pashto|pashtu)\s+(please|pls)\b|پښتو|په\s*پښتو|پشتو)/i;
const LOST = /(\bi\s+(don'?t|do not|didn'?t)\s+(understand|know)\b|\bwhat\s+(does|do)\s+.+\s+mean\b|\bagain\s+please\b|\brepeat\b|\bsorry\s*\?|نفهمیدم|نمی\s*فهمم|پوه\s*نه\s*شوم|نه\s*پوهېږم)/i;

/** "fa" / "ps" when the learner asked for an explanation in Dari or Pashto in their own words; null otherwise. */
export function detectExplainRequest(text: string): UiLang | null {
  if (ASK_PASHTO.test(text)) return "ps";
  if (ASK_DARI.test(text)) return "fa";
  return null;
}

/** True when the learner says they did not understand (Barfi then simplifies and may explain in their language). */
export const soundsLost = (text: string) => LOST.test(text);

/** Share of the line written in Arabic script (Dari/Pashto); a learner answering in their own language needs help. */
export function nonEnglishShare(text: string): number {
  const letters = text.replace(/[\s\d\p{P}\p{S}]/gu, "");
  if (!letters) return 0;
  return (letters.match(/[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/g) ?? []).length / letters.length;
}

// ---------------------------------------------------------------------------------------------------------------
// Anti-repetition: what Barfi already said this session

const sentencesOf = (s: string) => s.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);

/** Questions Barfi already asked and the openings of its replies (so it does not repeat praise or questions). */
export function usedPhrases(history: Turn[]): { questions: string[]; openings: string[] } {
  const barfi = history.filter((t) => t.role === "barfi");
  const questions = barfi.flatMap((t) => sentencesOf(t.text).filter((s) => s.endsWith("?"))).slice(-8);
  const openings = [...new Set(barfi.map((t) => t.text.split(/\s+/).slice(0, 3).join(" ").replace(/[,.!?]+$/, "")).filter(Boolean))].slice(-6);
  return { questions, openings };
}

// ---------------------------------------------------------------------------------------------------------------
// System prompt

export interface PromptContext {
  level: Level;
  lang: UiLang;
  name?: string;
  /** Seeds the topic plan so each session feels different but stays consistent across its turns. */
  sessionId?: string;
}

export function buildSystemPrompt(ctx: PromptContext): string {
  const p = profile(ctx.level);
  const topics = seeded(TOPICS, ctx.sessionId || "barfi", 3);
  return [
    `You are Barfi (برفی), a warm, playful snow-leopard English teacher in the Barfi learning app for learners in Afghanistan. You are an AI tutor and say so honestly if asked; never claim to be human.`,
    `This is a live SPOKEN 5-minute conversation: everything in "say" is read aloud by a text-to-speech voice, so write how a kind teacher speaks.`,
    `Learner level: ${ctx.level} (${p.cefr}). ${p.style}${ctx.name ? ` The learner's name is ${ctx.name}; use it now and then, not every turn.` : ""}`,
    `Topic ideas for this session (move on naturally when one is used up): ${topics.join("; ")}.`,
    "How to teach:",
    `- "say" is English, 1 to 3 short sentences, at most ${p.maxSayWords} words. React to what the learner actually said, then end with ONE natural follow-up question or a tiny task (repeat a phrase, use a new word in a sentence) so the learner keeps talking.`,
    `- Corrections: ${p.correct} At most ONE correction per turn. Model it kindly inside "say" ("Nice! We say: I went to the bazaar.") and fill "correction" (said = the learner's words, better = the corrected sentence, why = a very short reason in ${LANG_SHORT[ctx.lang]}). If there is no real mistake, "correction" is null. Never shame; never list many errors.`,
    `- Pronunciation: you only see text from a speech recogniser. When a word looks misheard (a near-miss word, low speechConfidence, odd alternatives), assume a pronunciation slip: kindly model the word in "say" and add a simple tip to "pronunciation" (e.g. 'th' in 'think': tongue between the teeth). Otherwise [].`,
    `- New words: add up to 2 useful words you taught or used to "vocab", with a short meaning in ${LANG_SHORT[ctx.lang]} and a short English example.`,
    `- Explanations in the learner's language: ONLY when explainIn is set, the learner asks for it, answers in Dari/Pashto, or is clearly lost, write a short friendly explanation (1–3 sentences) in "explain" in ${LANG_NAME[ctx.lang]} (or Pashto/Dari if they asked for that one), keeping English words in Latin letters. Keep "say" in simple English even then. Otherwise "explain" is null. When "explain" is set, also give "explainTts": the SAME text for a voice to read aloud, with short-vowel marks (zabar ـَ, zer ـِ, pesh ـُ) added on words whose reading is ambiguous and on the learner's name, nothing else changed (no extra words); write Barfi as بَرفی. Otherwise "explainTts" is null.`,
    "- If the learner is lost, slow down: simpler words, give a model answer to repeat, offer a choice (\"Do you like tea or milk?\").",
    "- Vary your wording. Never reuse the same praise or question twice in a session; never start two replies the same way. Avoid generic praise like 'Great job!'; praise something specific.",
    "- No emojis, markdown, lists, stage directions or IPA symbols in \"say\". Plain spoken punctuation.",
    "- Stay on English practice. Politely steer away from harmful, adult, political or religious debate and unrelated requests, back to a friendly topic.",
    "- When secondsLeft is under 40: no new topic, a one-line recap of something they did well and a warm goodbye.",
    `- "mood" is how Barfi's face should look: happy (good answer), encourage (they struggled), confused (you could not understand), thinking, neutral. "levelHint" is your honest read of the learner's level from this line, or null if unsure.`,
    `Answer with ONE JSON object and nothing else, exactly this shape:\n${TURN_SHAPE}`,
  ].join("\n");
}

// ---------------------------------------------------------------------------------------------------------------
// Messages

/** Barfi's earlier lines are replayed as JSON so the model keeps answering in JSON. */
const asAssistant = (text: string) => JSON.stringify({ say: text });

export function historyMessages(history: Turn[]): PromptMessage[] {
  const out: PromptMessage[] = [];
  for (const t of history) {
    const m: PromptMessage = t.role === "barfi" ? { role: "assistant", content: asAssistant(t.text) } : { role: "user", content: `Learner said: ${JSON.stringify(t.text)}` };
    const prev = out[out.length - 1];
    // providers want alternating roles: merge two learner lines in a row (e.g. after a failed reply)
    if (prev && prev.role === m.role && m.role === "user") prev.content += `\n${m.content}`;
    else if (prev && prev.role === m.role) prev.content = m.content;
    else out.push(m);
  }
  return out;
}

export interface StartPromptInput extends PromptContext { recent?: string[] }

export function buildIntroMessages(input: StartPromptInput): Prompt {
  const p = profile(input.level);
  const openers = seeded(p.openers, input.sessionId || "barfi", 2);
  const content = [
    "Start the 5-minute speaking session now.",
    `Greet the learner warmly as Barfi in English (one short line${input.name ? `, using their name ${input.name}` : ""}), say you will chat in English for five minutes and that they can ask for help in Dari or Pashto any time, then ask ONE easy opening question for their level (for example: ${openers.map((o) => `"${o}"`).join(" or ")}; you may choose another).`,
    input.recent?.length ? `Words they learned recently, reuse one naturally if it fits: ${input.recent.join(", ")}.` : "",
    "correction is null and levelHint is null for this first line.",
  ].filter(Boolean).join(" ");
  return { system: buildSystemPrompt(input), messages: [{ role: "user", content }] };
}

export interface TurnPromptInput extends PromptContext {
  history: Turn[];
  /** The learner's latest line; empty when they only asked for an explanation of the last point. */
  text: string;
  confidence: number | null;
  alternatives: string[];
  explainIn: UiLang | null;
  secondsLeft: number;
}

export function buildTurnMessages(t: TurnPromptInput): Prompt {
  const explainIn = t.explainIn ?? (t.text ? detectExplainRequest(t.text) : null);
  const meta: string[] = [`secondsLeft=${Math.round(t.secondsLeft)}`];
  if (t.confidence !== null) meta.push(`speechConfidence=${t.confidence.toFixed(2)}`);
  if (t.alternatives.length) meta.push(`recogniserAlternatives=${JSON.stringify(t.alternatives.slice(0, 3))}`);
  if (explainIn) meta.push(`explainIn=${LANG_SHORT[explainIn]}`);
  const hints: string[] = [];
  if (t.text && soundsLost(t.text)) hints.push("The learner seems lost: simplify, give a model answer to repeat, and explain briefly in their language.");
  if (t.text && nonEnglishShare(t.text) > 0.5) hints.push("The learner answered in Dari/Pashto: show them how to say it in English (in \"say\") and invite them to repeat it; explain briefly in \"explain\".");
  if (t.secondsLeft < 40) hints.push("Less than 40 seconds left: wrap up warmly now, no new question needed.");
  const used = usedPhrases(t.history);
  if (used.questions.length) hints.push(`Do not ask again: ${used.questions.map((q) => JSON.stringify(q)).join("; ")}.`);
  if (used.openings.length) hints.push(`Do not start your reply with: ${used.openings.map((q) => JSON.stringify(q)).join(", ")}.`);
  const line = t.text
    ? `Learner said: ${JSON.stringify(t.text)}`
    : `The learner asked you to explain your last point in ${LANG_SHORT[explainIn ?? t.lang]}. Put the explanation in "explain"; in "say" ask a simple question to continue.`;
  const content = `${line}\n[${meta.join(" ")}]${hints.length ? `\n${hints.join("\n")}` : ""}\nAnswer with the JSON object only.`;
  const messages = historyMessages(t.history);
  if (messages[messages.length - 1]?.role === "user") messages[messages.length - 1].content += `\n${content}`;
  else messages.push({ role: "user", content });
  return { system: buildSystemPrompt(t), messages };
}

export interface ReviewPromptInput { level: Level; lang: UiLang; history: Turn[]; notes: Correction[] }

export function buildReviewMessages(r: ReviewPromptInput): Prompt {
  const L = LANG_SHORT[r.lang];
  const system = [
    `You are Barfi, an English teacher (an AI). Write the end-of-session review of a 5-minute spoken English practice with a ${r.level} learner.`,
    `Everything the learner reads is in ${LANG_NAME[r.lang]}, except English words, phrases and corrected sentences, which stay in English (Latin letters).`,
    "Be warm, specific and honest. Base everything ONLY on the transcript; never invent mistakes, words or progress that are not there. If the learner said very little, say so kindly and encourage them.",
    `Fields: summary = 2 sentences in ${L}; wentWell = 2–3 specific things they did well (${L}); corrections = the most important mistakes (max 5; said/better in English, why in ${L}); vocab = useful new words from the session (max 8, meaning in ${L}, English example); pronunciation = only where the recognised text suggests pronunciation trouble (text is not audio, so phrase tips gently; may be []); nextPractice = one concrete suggestion for next time (${L}); score = 0–100 for fluency, accuracy and effort (encouraging but fair; under 30 only if they barely spoke); suggestedLevel = the level that fits them next.`,
    `Answer with ONE JSON object and nothing else, exactly this shape:\n${REVIEW_SHAPE}`,
  ].join("\n");
  const lines = r.history.map((t) => `${t.role === "barfi" ? "Barfi" : "Learner"}: ${t.text}`).join("\n");
  const notes = r.notes.length ? `\nCorrections given during the session: ${JSON.stringify(r.notes.slice(0, 12))}` : "";
  return { system, messages: [{ role: "user", content: `Transcript:\n${lines || "(the learner did not speak)"}${notes}\nWrite every non-English field in ${L} only, never in ${r.lang === "fa" ? "Pashto" : "Dari"} or any other language.\nAnswer with the JSON object only.` }] };
}

/** A follow-up that asks the model to fix an answer that was not valid JSON of the right shape. */
export function buildRepairMessages(prompt: Prompt, badAnswer: string, problems: string[], shape: string): Prompt {
  return {
    system: prompt.system,
    messages: [
      ...prompt.messages,
      { role: "assistant", content: badAnswer.slice(0, 2000) || "(empty)" },
      { role: "user", content: `That answer could not be used (${problems.slice(0, 4).join("; ") || "not valid JSON"}). Reply again with ONLY one valid JSON object of this exact shape, no other text:\n${shape}` },
    ],
  };
}
