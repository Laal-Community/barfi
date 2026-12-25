// Lip sync (LipSyncService): follows the voice's real playback clock. A plan is made from estimated word lengths
// when an utterance begins and is re-anchored on every word-boundary event the engine reports (or replaced by exact
// word times / an explicit viseme timeline), so the mouth never drifts more than one word from the sound.
// Audio volume is never used. frame() gives per-frame viseme weights with coarticulation (blendAt below).
import type { LipFrame, LipSyncService, TimedWord, Viseme, VisemeKey, VisemeWeights } from "./types";
import { VISEME_MOUTH, estimateWordSeconds, isVowel, utteranceTimeline } from "./lipsyncVisemes";

interface Word { text: string; at: number }
const SILENT: LipFrame = { weights: { sil: 1 }, viseme: "sil", open: 0 };
/** Longest crossfade into a viseme (seconds); short visemes blend over less (at most 40% of their length). */
export const BLEND_S = 0.07;
/** Lips and teeth must really meet for p/b/m and f/v: those blend in over at most this (seconds). */
const CLOSE_BLEND_S = 0.035;
/** Share of a consonant's shape that already takes the rounding of the vowel after it ("soon", "two"). */
const ROUND_AHEAD = 0.35;

const smooth = (e0: number, e1: number, x: number) => { if (x <= e0) return 0; if (x >= e1) return 1; const k = (x - e0) / (e1 - e0); return k * k * (3 - 2 * k); };

/**
 * Viseme weights at time t from a timeline, with coarticulation: each key fades in over a window centred on its
 * start (sized to the keys around it, so the weights always sum to 1), lips close crisply for p/b/m and f/v, and
 * a consonant before a rounded vowel (o, u, w) already rounds the lips. Pure.
 */
export function blendAt(keys: readonly VisemeKey[], t: number): VisemeWeights {
  const n = keys.length;
  if (!n || t < keys[0].t - BLEND_S) return { sil: 1 };
  // binary search: the last key at or before t
  let lo = 0, hi = n - 1, at = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (keys[mid].t <= t) { at = mid; lo = mid + 1; } else hi = mid - 1; }
  const len = (i: number) => (i < 0 ? Infinity : i + 1 < n ? keys[i + 1].t - keys[i].t : 0.25);
  const half = (i: number) => {   // half-width of key i's fade-in window
    if (i <= 0 && i !== 0) return 0;
    const lim = (keys[i].v === "PP" || keys[i].v === "FF") ? CLOSE_BLEND_S : BLEND_S;
    return Math.max(0.005, Math.min(lim, 0.4 * len(i), 0.4 * len(i - 1)));
  };
  const edge = (i: number) => (i >= n ? 0 : i < 0 ? 1 : smooth(keys[i].t - half(i), keys[i].t + half(i), t));
  const w: VisemeWeights = {};
  const add = (v: Viseme, x: number) => { if (x > 1e-4) w[v] = (w[v] ?? 0) + x; };
  // only the keys around t can have weight: the one we are in, its neighbours (their windows overlap t)
  for (let i = Math.max(-1, at - 1); i <= Math.min(n - 1, at + 1); i++) {
    const x = edge(i) - edge(i + 1);
    if (x <= 0) continue;
    if (i < 0) { add("sil", x); continue; }
    const v = keys[i].v, next = keys[i + 1]?.v;
    if (!isVowel(v) && v !== "sil" && v !== "PP" && v !== "FF" && (next === "O" || next === "U")) { add(v, x * (1 - ROUND_AHEAD)); add(next, x * ROUND_AHEAD); }
    else add(v, x);
  }
  const sum = Object.values(w).reduce((a, b) => a + (b ?? 0), 0);
  if (sum <= 0) return { sil: 1 };
  for (const k of Object.keys(w) as Viseme[]) w[k] = (w[k] ?? 0) / sum;
  return w;
}

/** The heaviest viseme of a set of weights. */
export function dominant(w: VisemeWeights): Viseme {
  let best: Viseme = "sil", bw = -1;
  for (const [k, x] of Object.entries(w) as [Viseme, number][]) if (x > bw) { best = k; bw = x; }
  return best;
}

/** Jaw openness 0..1 of a blend (each viseme's openness, weighted). */
export function openness(w: VisemeWeights): number {
  let o = 0;
  for (const [k, x] of Object.entries(w) as [Viseme, number][]) o += VISEME_MOUTH[k].open * x;
  return Math.max(0, Math.min(1, o));
}

/** Words of a text with their character offsets (what boundary / onRangeStart events point at). */
export function wordsWithOffsets(text: string): Word[] {
  const out: Word[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push({ text: m[0], at: m.index });
  return out;
}

/** Index of the word containing char offset `i`. */
export function wordIndexAt(words: readonly Word[], i: number): number {
  for (let k = words.length - 1; k >= 0; k--) if (words[k].at <= i) return k;
  return 0;
}

export class LipSync implements LipSyncService {
  private keys: VisemeKey[] = [];
  private words: Word[] = [];
  private rate = 1;
  private clock: () => number = () => 0;
  private active = false;
  private exact = false;
  private endsAt = 0;

  get speaking() { return this.active; }

  begin(text: string, rate: number, clock: () => number) {
    this.words = wordsWithOffsets(text);
    this.rate = rate;
    this.clock = clock;
    this.active = true;
    this.exact = false;
    this.plan(0, clock());
  }

  private plan(from: number, t0: number) {
    let t = t0;
    const words: TimedWord[] = this.words.slice(from).map((w) => { const d = estimateWordSeconds(w.text, this.rate); const x = { text: w.text, start: t, dur: d }; t += d; return x; });
    this.keys = utteranceTimeline(words, this.rate);
    this.endsAt = t + 0.15;
  }

  setTimeline(keys: VisemeKey[]) {
    if (!keys.length) return;
    this.exact = true;
    this.keys = [...keys].sort((a, b) => a.t - b.t);
    this.endsAt = this.keys[this.keys.length - 1].t + 0.15;
  }

  setWords(words: TimedWord[]) {
    if (!words.length) return;
    this.exact = true;
    this.keys = utteranceTimeline(words, this.rate);
    const last = words[words.length - 1];
    this.endsAt = last.start + (last.dur ?? estimateWordSeconds(last.text, this.rate)) + 0.15;
  }

  word(charIndex: number) {
    if (!this.active || this.exact) return;
    this.plan(wordIndexAt(this.words, charIndex), this.clock());
  }

  end() { this.active = false; this.keys = []; }

  frame(): LipFrame {
    if (!this.active) return SILENT;
    const t = this.clock();
    // an engine that stops reporting (or a long pause) closes the mouth instead of freezing it open
    if (t > this.endsAt + 0.4) return SILENT;
    const weights = blendAt(this.keys, t);
    return { weights, viseme: dominant(weights), open: openness(weights) };
  }

  /** Tests and debugging: the current plan. */
  timeline(): readonly VisemeKey[] { return this.keys; }
}
