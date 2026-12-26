// Streaming cloud voice for the recorded-turn flow: Barfi starts talking as soon as the first audio arrives instead of
// after the whole line is made. The server (api/tutor.ts action "tts" with stream: true) pipes raw 16-bit PCM from
// Aura / ElevenLabs; this plays it gaplessly through Web Audio (works in iOS Safari and Android WebView, where
// MediaSource for MP3 is missing or limited) and drives the SAME LipSync / LipFrame as every other voice, reading the
// mouth shapes from the sound itself (live/lip.ts, as in a Gemini Live call).
//
// A line is cut into its first sentence and the rest: the short first part is ready sooner, the rest is fetched at
// the same time and plays right after. An explanation (Dari/Pashto) is a second segment, fetched while the English
// plays. `onAudible` fires when the first sample is actually heard, so the caller shows the text then, not before.
import type { LipSyncService, SpeakOutcome, TtsStream, Api } from "../types";
import type { PlayerLike } from "../live/audio";
import { LiveLipFeed } from "../live/lip";
import { base64ToBytes } from "../live/pcm";

export type StreamLang = "en" | "fa" | "ps";
export interface Segment { text: string; lang: StreamLang }

/** Fetches one piece of speech. */
export type StreamFetch = (piece: { text: string; lang: StreamLang }, signal: AbortSignal) => Promise<Api<TtsStream>>;

export interface StreamPlayer extends PlayerLike {
  /** Decodes a whole encoded line (MP3) when a voice could not stream. */
  decode?(bytes: Uint8Array): Promise<{ x: Float32Array; rate: number }>;
}

/** Seconds of audio collected before the first sample is scheduled (hides network jitter at the start). */
export const PREBUFFER_S = 0.2;
/** After that, blocks are scheduled once at least this much has arrived (or the piece ended). */
export const BLOCK_S = 0.08;
/** If the queue ran dry mid-line, wait for this much before going on (one short pause instead of many clicks). */
export const REBUFFER_S = 0.15;
/** Pause between the English line and its explanation. */
export const SEGMENT_GAP_S = 0.3;

const ABBREV = /\b(Mr|Mrs|Ms|Dr|St|e\.g|i\.e|etc|vs)\.$/i;

/** First sentence and the rest (one piece when the text is short or has one sentence). */
export function splitForSpeech(text: string): string[] {
  const t = text.trim();
  if (!t) return [];
  const re = /[.!?؟।۔](["'»”)\]]*)(\s+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const end = m.index + 1 + m[1].length;
    const first = t.slice(0, end).trim(), rest = t.slice(end + m[2].length).trim();
    if (ABBREV.test(t.slice(0, m.index + 1))) continue;
    if (first.length < 6) continue;          // "Hi!" alone is too short to be worth its own request
    if (rest.length < 12) break;              // nothing much left: one piece
    return [first, rest];
  }
  return [t];
}

/** 16-bit little-endian PCM bytes -> floats, keeping an odd trailing byte for the next chunk. */
export class PcmDecoder {
  private carry: number | null = null;
  push(b: Uint8Array): Float32Array {
    let bytes = b;
    if (this.carry !== null) { const j = new Uint8Array(b.length + 1); j[0] = this.carry; j.set(b, 1); bytes = j; this.carry = null; }
    if (bytes.length & 1) { this.carry = bytes[bytes.length - 1]; bytes = bytes.subarray(0, bytes.length - 1); }
    const n = bytes.length >> 1, out = new Float32Array(n);
    for (let i = 0; i < n; i++) { let v = bytes[2 * i] | (bytes[2 * i + 1] << 8); if (v >= 0x8000) v -= 0x10000; out[i] = v / 0x8000; }
    return out;
  }
}

const concat = (parts: Float32Array[], len: number) => { const o = new Float32Array(len); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };

/** One piece's audio as it arrives. */
class Piece {
  parts: Float32Array[] = [];
  len = 0;
  rate = 24_000;
  done = false;
  problem: string | null = null;
  private wake: (() => void) | null = null;
  constructor(readonly text: string, readonly lang: StreamLang, readonly seg: number) {}
  push(x: Float32Array) { if (x.length) { this.parts.push(x); this.len += x.length; } this.notify(); }
  finish(problem: string | null = null) { this.done = true; this.problem = problem; this.notify(); }
  private notify() { const w = this.wake; this.wake = null; w?.(); }
  /** Resolves when more audio arrived or the piece ended. */
  changed(): Promise<void> { return this.done ? Promise.resolve() : new Promise((r) => { this.wake = r; }); }
  /** Takes everything buffered so far. */
  take(): Float32Array { const x = concat(this.parts, this.len); this.parts = []; this.len = 0; return x; }
}

export interface StreamSpeakResult {
  outcome: SpeakOutcome;
  /** Per segment: did any of it play? */
  played: boolean[];
  /** Per segment: why it could not play (an Api problem, or "empty"), null when it played or was not reached. */
  problems: (string | null)[];
}

export interface StreamVoice {
  speak(segments: Segment[], opts: { rate?: number; onAudible?: () => void }): Promise<StreamSpeakResult>;
  /** The last finished line again, from memory (no request, no quota). */
  canReplay(text: string): boolean;
  replay(onAudible?: () => void): Promise<SpeakOutcome>;
  stop(): void;
  setMuted(m: boolean): void;
}

export interface StreamVoiceDeps {
  fetch: StreamFetch;
  player: StreamPlayer;
  lipsync: LipSyncService;
  sleep?: (ms: number) => Promise<void>;
  later?: (f: () => void, ms: number) => unknown;
}

export function createStreamVoice(d: StreamVoiceDeps): StreamVoice {
  const sleep = d.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const later = d.later ?? ((f: () => void, ms: number) => setTimeout(f, ms));
  const lip = new LiveLipFeed(d.lipsync);
  let run = 0;
  let ctl: AbortController | null = null;
  let last: { text: string; x: Float32Array; rate: number } | null = null;

  function open(p: Piece, signal: AbortSignal) {
    void (async () => {
      const r = await d.fetch({ text: p.text, lang: p.lang }, signal).catch(() => ({ ok: false as const, problem: "error" as const }));
      if (!r.ok) { p.finish(r.problem); return; }
      try {
        if (r.value.kind === "pcm") {
          p.rate = r.value.rate;
          const dec = new PcmDecoder();
          for await (const c of r.value.chunks) { if (signal.aborted) break; p.push(dec.push(c)); }
        } else {
          if (!d.player.decode) { p.finish("unsupported"); return; }
          const a = await d.player.decode(base64ToBytes(r.value.audio));
          p.rate = a.rate; p.push(a.x);
        }
        p.finish(p.len || p.parts.length ? null : "empty");
      } catch { p.finish(p.len ? null : "error"); }
    })();
  }

  /** Waits until everything scheduled has been heard (or the run was stopped). */
  async function drain(id: number) {
    for (;;) {
      if (id !== run) return false;
      const left = d.player.endsAt() - d.player.clock();
      if (left <= 0.01) return true;
      await sleep(Math.min(250, Math.max(10, left * 1000)));
    }
  }

  async function speak(segments: Segment[], opts: { rate?: number; onAudible?: () => void }): Promise<StreamSpeakResult> {
    stop();
    const id = run;
    const c = new AbortController();
    ctl = c;
    const played = segments.map(() => false), problems: (string | null)[] = segments.map(() => null);
    const pieces = segments.flatMap((s, i) => splitForSpeech(s.text).map((t) => new Piece(t, s.lang, i)));
    if (!pieces.length) return { outcome: "error", played, problems };
    // at most two requests in flight: the next piece opens when the one before it starts playing
    let opened = 0;
    const openNext = () => { if (opened < pieces.length && !c.signal.aborted) open(pieces[opened++], c.signal); };
    openNext(); openNext();

    let audible = false, lipOn = false, firstSeg = -1;
    const all: Float32Array[] = [];
    let allLen = 0, rateAll = 24_000;
    const schedule = (x: Float32Array, rate: number) => {
      const at = d.player.enqueue(x, rate);
      if (!lipOn) { lipOn = true; lip.start(() => d.player.clock()); }
      lip.push(x, rate, at);
      if (!audible) {
        audible = true;
        const f = opts.onAudible;
        if (f) later(() => { if (id === run) f(); }, Math.max(0, (at - d.player.clock()) * 1000));
      }
    };

    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (id !== run) break;
      if (problems[p.seg] !== null) continue;             // an earlier part of this segment failed: skip the rest of it
      if (i + 1 >= opened) openNext();
      if (played[p.seg] === false && p.seg !== firstSeg && firstSeg >= 0) {
        // a new segment after one that played: a short breath between them
        const gap = new Float32Array(Math.round(p.rate * SEGMENT_GAP_S));
        await waitFor(p, () => p.len > 0 || p.done, id);
        if (id !== run) break;
        if (p.len) { schedule(gap, p.rate); }
      }
      let need = audible ? BLOCK_S : PREBUFFER_S;
      let got = 0;
      for (;;) {
        await waitFor(p, () => p.done || p.len >= need * p.rate, id);
        if (id !== run) break;
        if (p.len) {
          // the queue ran dry while we waited: collect a bit more before going on
          if (!p.done && audible && d.player.endsAt() < d.player.clock() + 0.02 && need < REBUFFER_S && p.len < REBUFFER_S * p.rate) { need = REBUFFER_S; continue; }
          const x = p.take();
          schedule(x, p.rate);
          all.push(x); allLen += x.length; rateAll = p.rate; got += x.length;
          if (firstSeg < 0) firstSeg = p.seg;
          played[p.seg] = true;
          need = BLOCK_S;
        }
        if (p.done && !p.len) break;
      }
      if (id !== run) break;
      if (!got && p.problem) {
        problems[p.seg] = p.problem;
        if (p.seg === 0 && !audible) { c.abort(); lip.stop(); return { outcome: "error", played, problems }; }
      }
    }
    if (id !== run) { return { outcome: "stopped", played, problems }; }
    if (!audible) { lip.stop(); return { outcome: "error", played, problems }; }
    const ok = await drain(id);
    if (!ok) return { outcome: "stopped", played, problems };
    lip.stop();
    if (allLen && problems.every((x) => x === null)) last = { text: segments.map((s) => s.text).join("\n"), x: concat(all, allLen), rate: rateAll };
    if (id === run) ctl = null;
    return { outcome: "done", played, problems };
  }

  async function waitFor(p: Piece, cond: () => boolean, id: number) {
    while (!cond() && id === run) await Promise.race([p.changed(), sleep(500)]);
  }

  function stop() {
    run++;
    ctl?.abort(); ctl = null;
    d.player.flush();
    lip.stop();
  }

  return {
    speak,
    canReplay: (text) => !!last && last.text.split("\n")[0] === text,
    async replay(onAudible) {
      if (!last) return "error";
      stop();
      const id = run, l = last;
      const at = d.player.enqueue(l.x, l.rate);
      lip.start(() => d.player.clock());
      lip.push(l.x, l.rate, at);
      if (onAudible) later(() => { if (id === run) onAudible(); }, Math.max(0, (at - d.player.clock()) * 1000));
      const ok = await drain(id);
      if (!ok) return "stopped";
      lip.stop();
      return "done";
    },
    stop,
    setMuted: (m) => d.player.setMuted(m),
  };
}
