// Turning model answers into the shapes the app expects (TurnReply, Review), never trusting the model's JSON: every
// field is type-checked, cut to size and cleaned; spoken text is made speakable and kept to 1–3 short sentences. A
// parse reports its problems so the engine can ask the model to repair its answer once. fallbackReview() builds an
// honest review from what the session actually collected when the model cannot write one.
import { LEVELS, MOODS, type Correction, type Level, type Mood, type PronNote, type Review, type Turn, type TurnReply, type UiLang, type VocabItem } from "./contract.js";
import { extractJson } from "../llm/json.js";
import { estimateLevel, profile } from "./levels.js";

export type Parsed<T> = { ok: true; value: T; issues: string[] } | { ok: false; issues: string[] };

/** Plain text: control characters removed, whitespace trimmed, cut to `max` characters. */
export const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").slice(0, max).trim() : "";

const ARABIC = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/;
const KINDS = ["grammar", "vocabulary", "pronunciation", "structure"] as const;

export function asCorrection(v: unknown): Correction | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const said = clean(x.said ?? x.original, 300), better = clean(x.better ?? x.fixed ?? x.corrected, 300);
  if (!said || !better) return null;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]/g, "").replace(/\s+/g, " ").trim();
  if (norm(said) === norm(better)) return null;
  const kind = (KINDS as readonly string[]).includes(x.kind as string) ? (x.kind as Correction["kind"]) : "grammar";
  const severity = x.severity === "major" || x.severity === "minor" ? x.severity : undefined;
  return { said, better, why: clean(x.why ?? x.explain, 400), kind, ...(severity ? { severity } : {}) };
}

export function asVocab(v: unknown): VocabItem | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const word = clean(x.word, 60), meaning = clean(x.meaning, 160);
  if (!word || !/[a-z]/i.test(word)) return null;
  const example = clean(x.example, 200);
  return example ? { word, meaning, example } : { word, meaning };
}

export function asPron(v: unknown): PronNote | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const word = clean(x.word, 60), tip = clean(x.tip, 240);
  return word && tip ? { word, tip } : null;
}

function list<T>(v: unknown, f: (x: unknown) => T | null, max: number, key?: (x: T) => string): T[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>(), out: T[] = [];
  for (const raw of v) {
    const x = f(raw);
    if (!x) continue;
    const k = key ? key(x).toLowerCase() : "";
    if (k && seen.has(k)) continue;
    if (k) seen.add(k);
    out.push(x);
    if (out.length >= max) break;
  }
  return out;
}

/** Spoken text must be plain: no markdown, emojis, stage directions or IPA, which a TTS voice would read out. */
export function speakable(s: string): string {
  return s
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
    .replace(/[*_`#>~|]/g, "")
    .replace(/\((?:laughs?|smiles?|giggles?|chuckles?|pause)\)/gi, "")
    .replace(/\/[^/\s]*[ˈˌəɪʊæɔʃʒθðŋ][^/\s]*\//g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Keep a spoken reply short: at most `maxSentences` sentences and about `maxWords` words. When cutting, the reply's
 * last question is kept (the learner needs something to answer).
 */
export function shorten(say: string, maxSentences = 3, maxWords = 45): { text: string; cut: boolean } {
  const parts = say.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [say];
  const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
  if (parts.length <= maxSentences && words(say) <= maxWords) return { text: say, cut: false };
  const qIdx = parts.map((p, i) => (p.endsWith("?") ? i : -1)).filter((i) => i >= 0).pop();
  const keep: string[] = [];
  let count = 0;
  const reserve = qIdx !== undefined ? words(parts[qIdx]) : 0;
  for (let i = 0; i < parts.length && keep.length < maxSentences - (qIdx !== undefined ? 1 : 0); i++) {
    if (i === qIdx) continue;
    if (keep.length && count + words(parts[i]) + reserve > maxWords) break;
    keep.push(parts[i]); count += words(parts[i]);
  }
  if (qIdx !== undefined) keep.push(parts[qIdx]);
  let text = keep.join(" ");
  if (words(text) > maxWords + 10) text = text.split(/\s+/).slice(0, maxWords).join(" ").replace(/[,;:]$/, "") + ".";
  return { text, cut: true };
}

/**
 * A spoken turn asks ONE question, at the end (two questions in a row is a quiz, not a conversation). Earlier
 * questions are dropped when a later one exists; a reply that is only questions keeps its last one.
 */
export function oneQuestion(say: string): { text: string; cut: boolean } {
  const parts = say.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [say];
  const qs = parts.map((p, i) => (/\?["')\]]*$/.test(p) ? i : -1)).filter((i) => i >= 0);
  if (qs.length <= 1) return { text: say, cut: false };
  const last = qs[qs.length - 1];
  return { text: parts.filter((_, i) => i === last || !qs.includes(i)).join(" "), cut: true };
}

export interface TurnParseOptions {
  level: Level;
  /** Accept an answer that is plain text (no JSON) as the spoken line. The engine allows this only after a repair try. */
  allowPlain?: boolean;
}

/** The model's raw answer → TurnReply, or the problems that make it unusable. */
export function parseTurn(raw: string, opts: TurnParseOptions): Parsed<TurnReply> {
  const issues: string[] = [];
  const j = extractJson(raw);
  const x = j && typeof j === "object" && !Array.isArray(j) ? (j as Record<string, unknown>) : null;
  if (!x) {
    issues.push("no JSON object");
    const plain = speakable(clean(raw.replace(/<think>[\s\S]*?<\/think>/gi, ""), 600));
    if (!opts.allowPlain || !plain || /[{}]/.test(plain) || ARABIC.test(plain)) return { ok: false, issues };
    const s = shorten(plain, 3, profile(opts.level).maxSayWords);
    return { ok: true, issues, value: { say: s.text, explain: null, correction: null, vocab: [], pronunciation: [], mood: "neutral", levelHint: null } };
  }
  const sayRaw = speakable(clean(x.say ?? x.reply, 900));
  if (!sayRaw) { issues.push("say is missing"); return { ok: false, issues }; }
  if (ARABIC.test(sayRaw) && !/[a-z]{3}/i.test(sayRaw)) { issues.push("say must be English"); return { ok: false, issues }; }
  const q = oneQuestion(sayRaw);
  if (q.cut) issues.push("extra questions dropped");
  const s = shorten(q.text, 3, profile(opts.level).maxSayWords);
  if (s.cut) issues.push("say was shortened");
  let explain = clean(x.explain, 1200) || null;
  if (explain && !ARABIC.test(explain)) { explain = null; issues.push("explain was not in Dari/Pashto"); }
  // the voice-only copy must be the same text plus short vowels; anything else is dropped (the plain text is read then)
  let explainTts = explain ? clean(x.explainTts, 1400) || null : null;
  if (explainTts && explain && explainTts.replace(/[\u064B-\u065F\u0670]/g, "").replace(/\s+/g, " ").trim() !== explain.replace(/[\u064B-\u065F\u0670]/g, "").replace(/\s+/g, " ").trim()) { explainTts = null; issues.push("explainTts differed from explain"); }
  const correction = asCorrection(x.correction);
  if (x.correction && !correction) issues.push("correction dropped");
  return {
    ok: true,
    issues,
    value: {
      say: s.text,
      explain,
      ...(explainTts ? { explainTts } : {}),
      correction,
      vocab: list(x.vocab ?? x.newWords, asVocab, 3, (v) => v.word),
      pronunciation: list(x.pronunciation, asPron, 2, (p) => p.word),
      mood: MOODS.includes(x.mood as Mood) ? (x.mood as Mood) : correction ? "encourage" : "neutral",
      levelHint: LEVELS.includes(x.levelHint as Level) ? (x.levelHint as Level) : null,
    },
  };
}

/** The model's raw review answer → Review, or the problems that make it unusable. */
export function parseReview(raw: string, level: Level): Parsed<Review> {
  const issues: string[] = [];
  const j = extractJson(raw);
  const x = j && typeof j === "object" && !Array.isArray(j) ? (j as Record<string, unknown>) : null;
  if (!x) return { ok: false, issues: ["no JSON object"] };
  const summary = clean(x.summary, 700);
  if (!summary) return { ok: false, issues: ["summary is missing"] };
  const wentWell = Array.isArray(x.wentWell ?? x.didWell) ? ((x.wentWell ?? x.didWell) as unknown[]).map((w) => clean(w, 240)).filter(Boolean).slice(0, 4) : [];
  if (!wentWell.length) issues.push("wentWell is empty");
  const n = Number(x.score);
  if (!Number.isFinite(n)) issues.push("score is missing");
  return {
    ok: true,
    issues,
    value: {
      summary,
      wentWell,
      corrections: list(x.corrections ?? x.mistakes, asCorrection, 6, (c) => c.said),
      vocab: list(x.vocab ?? x.vocabulary, asVocab, 10, (v) => v.word),
      pronunciation: list(x.pronunciation ?? x.pronunciationNotes, asPron, 5, (p) => p.word),
      nextPractice: clean(x.nextPractice, 400),
      score: Number.isFinite(n) ? Math.round(Math.max(0, Math.min(100, n))) : 50,
      suggestedLevel: LEVELS.includes(x.suggestedLevel as Level) ? (x.suggestedLevel as Level) : level,
    },
  };
}

const FALLBACK_TEXT: Record<UiLang, { summary: (turns: number) => string; quiet: string; spoke: string; corrected: string; next: string }> = {
  fa: {
    summary: (n) => n ? `شما در این جلسه ${n} بار به انگلیسی صحبت کردید. آفرین، ادامه بدهید!` : "در این جلسه زیاد صحبت نکردید. دفعهٔ بعد کوشش کنید بیشتر گپ بزنید.",
    quiet: "شما جلسه را شروع کردید؛ این قدم اول است.",
    spoke: "شما به انگلیسی جواب دادید و گفتگو را ادامه دادید.",
    corrected: "اصلاح‌ها را دیدید؛ آن‌ها را یک بار بلند تکرار کنید.",
    next: "در جلسهٔ بعد، جمله‌های کامل بگویید و کلمه‌های نو را در جمله استفاده کنید.",
  },
  // ps: needs native review
  ps: {
    summary: (n) => n ? `تاسو په دې ناسته کې ${n} ځله په انګلیسي خبرې وکړې. شاباس، دوام ورکړئ!` : "په دې ناسته کې مو ډېرې خبرې ونه کړې. بله ځل هڅه وکړئ چې ډېرې خبرې وکړئ.",
    quiet: "تاسو ناسته پیل کړه؛ دا لومړی ګام دی.",
    spoke: "تاسو په انګلیسي ځواب ورکړ او خبرې مو دوام ورکړ.",
    corrected: "سمونونه مو ولیدل؛ یو ځل یې په لوړ غږ تکرار کړئ.",
    next: "په راتلونکې ناسته کې بشپړې جملې ووایئ او نوې کلمې په جمله کې وکاروئ.",
  },
};

/**
 * An honest review built only from what the session collected (used when the model cannot write one, so a finished
 * session always gets its review and progress is never lost). No invented feedback: counts, the corrections and words
 * actually given, and a level read from the learner's own lines.
 */
export function fallbackReview(input: { level: Level; lang: UiLang; history: Turn[]; notes: Correction[]; vocab?: VocabItem[]; pronunciation?: PronNote[] }): Review {
  const t = FALLBACK_TEXT[input.lang];
  const learner = input.history.filter((h) => h.role === "learner");
  const words = learner.reduce((n, h) => n + h.text.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length, 0);
  const wentWell = learner.length ? [t.spoke] : [t.quiet];
  if (input.notes.length) wentWell.push(t.corrected);
  const score = Math.max(10, Math.min(85, 20 + learner.length * 6 + Math.min(30, Math.floor(words / 4)) - input.notes.length * 2));
  const est = estimateLevel(learner.map((h) => h.text));
  return {
    summary: t.summary(learner.length),
    wentWell,
    corrections: input.notes.slice(0, 5),
    vocab: (input.vocab ?? []).slice(0, 8),
    pronunciation: (input.pronunciation ?? []).slice(0, 5),
    nextPractice: t.next,
    score: learner.length ? score : 10,
    suggestedLevel: est && est !== input.level ? (LEVELS.indexOf(est) > LEVELS.indexOf(input.level) ? LEVELS[LEVELS.indexOf(input.level) + 1] : LEVELS[LEVELS.indexOf(input.level) - 1]) : input.level,
  };
}
