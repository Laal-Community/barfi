// Lip sync, step 2: English text -> visemes (mouth shapes, via lipsyncPhonemes.ts) -> a timeline.
// Speech engines tell us WHEN each word starts (browser `boundary` events, Android onRangeStart, Google TTS <mark>
// time points); this file decides which mouth shapes the word needs and spreads them across its duration.
// Pure (no three.js, no DOM): tested in lipsync.test.ts.

import type { TimedWord, Viseme, VisemeKey } from "./types";
export type { TimedWord, Viseme, VisemeKey };

import { phonemeSpans, wordPhonemes, type VisemeSpan } from "./lipsyncPhonemes";

/** A word's mouth shapes with their relative lengths (seconds at rate 1): spelling -> phonemes -> visemes. */
export function wordSpans(word: string): VisemeSpan[] {
  return phonemeSpans(wordPhonemes(word));
}

/** The visemes of one word, in order, with repeats merged ("hello" -> aa nn O U). Unknown characters are skipped. */
export function wordVisemes(word: string): Viseme[] {
  return wordSpans(word).map((s) => s.v);
}

const VOWELS: ReadonlySet<Viseme> = new Set(["aa", "E", "I", "O", "U"]);
export const isVowel = (v: Viseme) => VOWELS.has(v);

/** Pause after a word for its punctuation (seconds at rate 1). */
const pauseAfter = (word: string) => (/[,;:]$/.test(word) ? 0.18 : /[.!?]$/.test(word) ? 0.32 : /[—–-]$/.test(word) ? 0.15 : 0.03);

/** Spoken length of a word in seconds: the sum of its phonemes' typical lengths, plus its punctuation pause. */
export function estimateWordSeconds(word: string, rate = 1): number {
  const spans = wordSpans(word);
  const sound = spans.length ? spans.reduce((t, s) => t + s.s, 0) : 0.12;
  return (Math.max(0.1, sound) + pauseAfter(word)) / Math.max(0.5, rate);
}

/**
 * The keys for one word starting at `start` (seconds) and lasting `dur`: each viseme gets the share of the word its
 * phonemes typically take (the punctuation pause is left silent), and the mouth closes ("sil") at the end of the word
 * when there is time before the next one. `closeAt` is when the next word starts.
 */
export function wordTimeline(word: string, start: number, dur: number, closeAt = Infinity): VisemeKey[] {
  const spans = wordSpans(word);
  if (!spans.length) return [];
  const sound = spans.reduce((t, s) => t + s.s, 0);
  const speak = Math.max(0.06, dur * Math.min(0.95, sound / (sound + pauseAfter(word))));
  const keys: VisemeKey[] = [];
  let t = start;
  for (const sp of spans) { keys.push({ t, v: sp.v }); t += (speak * sp.s) / sound; }
  if (closeAt - (start + speak) > 0.07) keys.push({ t: start + speak, v: "sil" });
  return keys;
}

/** A whole utterance's timeline from words with start times (durations estimated where not given). */
export function utteranceTimeline(words: TimedWord[], rate = 1): VisemeKey[] {
  const keys: VisemeKey[] = [];
  words.forEach((w, i) => {
    const next = words[i + 1]?.start ?? Infinity;
    const est = estimateWordSeconds(w.text, rate);
    const dur = w.dur ?? (Number.isFinite(next) ? Math.min(est * 1.25, Math.max(0.06, next - w.start)) : est);
    keys.push(...wordTimeline(w.text, w.start, dur, next));
  });
  keys.push({ t: (keys[keys.length - 1]?.t ?? 0) + 0.12, v: "sil" });
  return mergeShort(keys);
}

/** Words of a text laid out back to back from `t0` with estimated durations (no timing information from the engine). */
export function estimatedWords(text: string, rate = 1, t0 = 0): TimedWord[] {
  let t = t0;
  return text.split(/\s+/).filter(Boolean).map((w) => { const d = estimateWordSeconds(w, rate); const out = { text: w, start: t, dur: d }; t += d; return out; });
}

/** Keys closer than `min` seconds collapse (a texture swap faster than ~1.5 frames reads as flicker, not speech). */
export function mergeShort(keys: VisemeKey[], min = 0.05): VisemeKey[] {
  const out: VisemeKey[] = [];
  for (const k of [...keys].sort((a, b) => a.t - b.t)) {
    const last = out[out.length - 1];
    if (last && (k.t - last.t < min || last.v === k.v)) { if (last.v === k.v) continue; last.v = isVowel(k.v) ? k.v : last.v; continue; }
    out.push({ ...k });
  }
  return out;
}

/** The viseme a timeline holds at time t (binary search; "sil" before the first key). */
export function visemeAt(keys: readonly VisemeKey[], t: number): Viseme {
  let lo = 0, hi = keys.length - 1, ans = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (keys[mid].t <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
  return ans < 0 ? "sil" : keys[ans].v;
}

// ---------------------------------------------------------------------------------------------------------------
// Visemes -> the closest of Barfi's whole-face textures plus an openness (0–1). The 3D tutor stage draws all 15
// visemes itself (a mouth per viseme + jaw morph targets: src/tutor/stage/); this coarse table stays for renderers
// that only swap whole faces, and `open` drives jaw/head motion everywhere.

export type MouthFace = "smile" | "grin" | "laugh" | "surprised" | "neutral";
export interface MouthShape { face: MouthFace; open: number }

export const VISEME_MOUTH: Readonly<Record<Viseme, MouthShape>> = {
  sil: { face: "smile", open: 0 },
  PP: { face: "neutral", open: 0 },
  FF: { face: "grin", open: 0.2 },
  TH: { face: "grin", open: 0.3 },
  DD: { face: "grin", open: 0.35 },
  kk: { face: "grin", open: 0.4 },
  CH: { face: "grin", open: 0.3 },
  SS: { face: "grin", open: 0.2 },
  nn: { face: "smile", open: 0.15 },
  RR: { face: "surprised", open: 0.35 },
  aa: { face: "laugh", open: 1 },
  E: { face: "grin", open: 0.6 },
  I: { face: "grin", open: 0.45 },
  O: { face: "surprised", open: 0.8 },
  U: { face: "surprised", open: 0.55 },
};

/** The blink texture for a mouth, when the character has one (the open mouths have none: no blink mid-vowel). */
export const BLINK_FACE: Partial<Record<MouthFace | "sad", string>> = { smile: "smile_blink", grin: "grin_blink", neutral: "blink", sad: "sad_blink" };
