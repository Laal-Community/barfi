// Lip sync, step 1: English text -> visemes (mouth shapes) -> a timeline, from rule-based grapheme groups.
// Speech engines tell us WHEN each word starts (browser `boundary` events, Android onRangeStart, Google TTS <mark>
// time points); this file decides which mouth shapes the word needs and spreads them across its duration.
// Pure (no three.js, no DOM): tested in lipsync.test.ts.

import type { TimedWord, Viseme, VisemeKey } from "./types";
export type { TimedWord, Viseme, VisemeKey };

// Longest-first grapheme rules. Order matters: digraphs before single letters.
const RULES: [RegExp, Viseme][] = [
  [/^(tch|ch|sh|ge(?=$)|dge|j|zh)/, "CH"],
  [/^th/, "TH"],
  [/^(ph|f|v|gh(?=$))/, "FF"],
  [/^(ck|ng|nk|qu|c(?=[aou])|k|g|q|x)/, "kk"],
  [/^(ee|ea|ie|ey|ei|y(?=$))/, "I"],
  [/^(oo|ou|ew|ue|wh|w|u(?=[^aeiou]e))/, "U"],
  [/^(oa|ow|oe|or|o)/, "O"],
  [/^(au|aw|ar|ai|ay|a)/, "aa"],
  [/^(er|ir|ur|r)/, "RR"],
  [/^(e|i|y)/, "E"],
  [/^u/, "aa"],
  [/^(m|b|p)/, "PP"],
  [/^(n|l)/, "nn"],
  [/^(s|z|c)/, "SS"],
  [/^(t|d)/, "DD"],
  [/^h/, "aa"],
];

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** The visemes of one word, in order, with repeats merged ("hello" -> aa E nn O). Unknown characters are skipped. */
export function wordVisemes(word: string): Viseme[] {
  let w = word.toLowerCase().replace(/[’']/g, "");
  w = w.replace(/\d/g, (d) => NUMBER_WORDS[Number(d)]).replace(/[^a-z]/g, "");
  // silent letters that never shape the mouth
  w = w.replace(/^kn/, "n").replace(/^wr/, "r").replace(/mb$/, "m");
  // a final silent e ("make", "time") but not in short words ("she", "the", "me")
  if (w.length > 3 && /[aeiouy]/.test(w.slice(0, -2))) w = w.replace(/([^aeiou])e$/, "$1");
  const out: Viseme[] = [];
  let i = 0;
  while (i < w.length) {
    const rest = w.slice(i);
    let hit: [string, Viseme] | null = null;
    for (const [re, v] of RULES) { const m = re.exec(rest); if (m && m[0].length) { hit = [m[0], v]; break; } }
    if (!hit) { i++; continue; }
    if (out[out.length - 1] !== hit[1]) out.push(hit[1]);
    i += hit[0].length;
  }
  return out;
}

const VOWELS: ReadonlySet<Viseme> = new Set(["aa", "E", "I", "O", "U"]);
export const isVowel = (v: Viseme) => VOWELS.has(v);

/** Rough spoken length of a word in seconds at rate 1 (about 4 syllables a second, plus a little for consonants). */
export function estimateWordSeconds(word: string, rate = 1): number {
  const vs = wordVisemes(word);
  const vowels = Math.max(1, vs.filter(isVowel).length);
  const cons = vs.length - vs.filter(isVowel).length;
  const pause = /[,;:]$/.test(word) ? 0.18 : /[.!?]$/.test(word) ? 0.32 : 0.04;
  return (vowels * 0.2 + cons * 0.045 + pause) / Math.max(0.5, rate);
}

/**
 * The keys for one word starting at `start` (seconds) and lasting `dur`: vowels take longer than consonants, and the
 * mouth closes ("sil") at the end of the word when there is time before the next one. `closeAt` is when the next word
 * starts (the gap decides whether the mouth closes in between).
 */
export function wordTimeline(word: string, start: number, dur: number, closeAt = Infinity): VisemeKey[] {
  const vs = wordVisemes(word);
  if (!vs.length) return [];
  const weight = (v: Viseme) => (isVowel(v) ? 1.6 : v === "PP" || v === "FF" ? 0.9 : 0.7);
  const total = vs.reduce((s, v) => s + weight(v), 0);
  const speak = Math.max(0.06, dur * 0.88);
  const keys: VisemeKey[] = [];
  let t = start;
  for (const v of vs) { keys.push({ t, v }); t += (speak * weight(v)) / total; }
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
// Visemes -> Barfi's face. Barfi's GLB has no blend shapes; his expressions are full face textures (faces.ts). The
// mouths available are: closed smile, open grin (teeth), wide-open laugh, round "O" (surprised) and neutral. Each
// viseme maps to the closest mouth plus an openness (0–1) that drives the head/jaw motion.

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
