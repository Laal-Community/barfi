// Lip sync for the Gemini Live voice: the model's PCM audio has no word timings, so mouth shapes are read from the
// sound itself (loudness and brightness of each 50 ms window) and fed to the SAME LipSync / LipFrame interface the
// recorded-turn voices use (setTimeline on the playback clock). The avatar and its renderer don't know or care which
// voice engine is talking: same model, same clips, same mouth atlas. Pure apart from the LipSync it drives.
import type { LipSyncService, Viseme, VisemeKey } from "../types";
import { rms } from "./pcm";

export const WINDOW_S = 0.05;

/** Turns PCM blocks into viseme keys. Keeps a slowly decaying loudness peak so quiet and loud voices both move. */
export class PcmVisemer {
  private peak = 0.08;
  private last: Viseme = "sil";
  private lastLevel = 0;
  private flip = false;

  /** Keys for `x` (mono floats at `rate`) that starts playing at `t0` seconds on the playback clock. */
  keys(x: Float32Array, rate: number, t0: number): VisemeKey[] {
    const out: VisemeKey[] = [];
    const w = Math.max(1, Math.round(rate * WINDOW_S));
    for (let i = 0; i < x.length; i += w) {
      const end = Math.min(x.length, i + w);
      const level = rms(x, i, end);
      let zc = 0;
      for (let k = i + 1; k < end; k++) if ((x[k - 1] < 0) !== (x[k] < 0)) zc++;
      const zcr = zc / Math.max(1, end - i);
      this.peak = Math.max(level, this.peak * 0.995, 0.04);
      const v = this.pick(level / this.peak, level, zcr);
      if (v !== this.last || i === 0 && !out.length) out.push({ t: t0 + i / rate, v });
      this.last = v;
      this.lastLevel = level;
    }
    return out;
  }

  private pick(rel: number, level: number, zcr: number): Viseme {
    if (level < 0.012 || rel < 0.12) return "sil";
    // a sharp dip between loud windows reads as lips meeting (p, b, m)
    if (this.lastLevel > 0 && level < this.lastLevel * 0.35 && rel < 0.3) return "PP";
    if (zcr > 0.28) return rel > 0.5 ? "CH" : "SS";      // bright, noisy: s, sh, ch, f
    if (rel > 0.72) return "aa";
    if (rel > 0.45) { this.flip = !this.flip; return zcr > 0.12 ? (this.flip ? "E" : "I") : (this.flip ? "O" : "aa"); }
    if (rel > 0.25) return zcr > 0.12 ? "DD" : "U";
    return "nn";
  }

  reset() { this.last = "sil"; this.lastLevel = 0; }
}

/** Feeds a running LipSync from audio blocks as they are scheduled for playback. */
export class LiveLipFeed {
  private keys: VisemeKey[] = [];
  private visemer = new PcmVisemer();
  private on = false;
  constructor(private lipsync: LipSyncService) {}

  get active() { return this.on; }

  /** A Barfi turn starts: the mouth follows `clock` (seconds, the audio output clock). */
  start(clock: () => number) {
    this.keys = [];
    this.visemer.reset();
    this.on = true;
    this.lipsync.begin("", 1, clock);
    this.clock = clock;
  }
  private clock: () => number = () => 0;

  /** A block of the model's audio that starts playing at `at` (seconds on the same clock). */
  push(x: Float32Array, rate: number, at: number) {
    if (!this.on) return;
    const now = this.clock();
    this.keys = this.keys.filter((k) => k.t >= now - 1);
    this.keys.push(...this.visemer.keys(x, rate, at));
    // close the mouth at the end of what is scheduled so far
    this.keys.push({ t: at + x.length / rate, v: "sil" });
    this.keys = this.keys.filter((k, i, a) => !(k.v === "sil" && a[i + 1] && a[i + 1].t - k.t < 1e-3));
    this.lipsync.setTimeline(this.keys);
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    this.keys = [];
    this.lipsync.end();
  }

  /** Tests: the keys planned now. */
  timeline(): readonly VisemeKey[] { return this.keys; }
}
