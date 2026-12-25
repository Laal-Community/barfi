// Lip sync (LipSyncService): follows the voice's real playback clock. A plan is made from estimated word lengths
// when an utterance begins and is re-anchored on every word-boundary event the engine reports (or replaced by exact
// word times / an explicit viseme timeline), so the mouth never drifts more than one word from the sound.
// Audio volume is never used. frame() gives per-frame viseme weights with a short crossfade between visemes.
// STARTER implementation by the lead; Agent 4 (tutor-3d) owns lipsync* and the renderer side.
import type { LipFrame, LipSyncService, TimedWord, Viseme, VisemeKey } from "./types";
import { VISEME_MOUTH, estimateWordSeconds, utteranceTimeline, visemeAt } from "./lipsyncVisemes";

interface Word { text: string; at: number }
const SILENT: LipFrame = { weights: { sil: 1 }, viseme: "sil", open: 0 };
/** Crossfade time between two visemes (seconds). */
export const BLEND_S = 0.06;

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
  private cur: Viseme = "sil";
  private prev: Viseme = "sil";
  private changedAt = 0;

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

  end() { this.active = false; this.keys = []; this.cur = this.prev = "sil"; }

  frame(): LipFrame {
    if (!this.active) return SILENT;
    const t = this.clock();
    // an engine that stops reporting (or a long pause) closes the mouth instead of freezing it open
    const v: Viseme = t > this.endsAt + 0.4 ? "sil" : visemeAt(this.keys, t);
    if (v !== this.cur) { this.prev = this.cur; this.cur = v; this.changedAt = t; }
    const k = Math.max(0, Math.min(1, (t - this.changedAt) / BLEND_S));
    const weights: Partial<Record<Viseme, number>> = this.prev === this.cur || k >= 1 ? { [this.cur]: 1 } : { [this.prev]: 1 - k, [this.cur]: k };
    const open = (VISEME_MOUTH[this.prev].open * (1 - k)) + (VISEME_MOUTH[this.cur].open * k);
    return { weights, viseme: this.cur, open };
  }

  /** Tests and debugging: the current plan. */
  timeline(): readonly VisemeKey[] { return this.keys; }
}
