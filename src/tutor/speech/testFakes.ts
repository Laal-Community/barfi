// Test doubles for the Web Speech API and <audio> (tests run in Node). Not imported by app code.
import type { LipSyncService, LipFrame, TimedWord, VisemeKey } from "../types";
import type { RecEvent, RecResult } from "./recognition";

export class FakeRecognition {
  static instances: FakeRecognition[] = [];
  static throwOnStart = false;
  lang = ""; interimResults = false; maxAlternatives = 1; continuous = false;
  onresult: ((e: RecEvent) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  started = false; stopped = false; aborted = false;
  private results: RecResult[] = [];
  constructor() { FakeRecognition.instances.push(this); }
  start() { if (FakeRecognition.throwOnStart) throw new Error("InvalidStateError"); this.started = true; }
  stop() { this.stopped = true; }
  abort() { this.aborted = true; }
  static get last() { return FakeRecognition.instances[FakeRecognition.instances.length - 1]; }
  /** Engine heard words: interim (isFinal false) or final, with optional alternatives / confidence. */
  hear(text: string, isFinal = false, confidence = 0.9, alts: string[] = []) {
    const res = Object.assign([{ transcript: text, confidence }, ...alts.map((a) => ({ transcript: a, confidence: 0.5 }))], { isFinal }) as unknown as RecResult;
    // an interim result is replaced by the next result at the same index
    const lastIdx = this.results.length - 1;
    if (lastIdx >= 0 && !this.results[lastIdx].isFinal) this.results[lastIdx] = res; else this.results.push(res);
    this.onresult?.({ resultIndex: Math.max(0, this.results.length - 1), results: this.results });
  }
  error(code: string) { this.onerror?.({ error: code }); }
  end() { this.onend?.(); }
}

export class FakeUtterance {
  text: string; lang = ""; rate = 1; pitch = 1; volume = 1; voice: unknown = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onboundary: ((e: { name?: string; charIndex: number; charLength?: number }) => void) | null = null;
  constructor(t: string) { this.text = t; }
}

export class FakeSynth {
  queue: FakeUtterance[] = [];
  spoken: FakeUtterance[] = [];
  voices: { name: string; lang: string; localService?: boolean; default?: boolean }[] = [];
  paused = 0; resumed = 0; cancelled = 0; speaking = false;
  /** When true, utterances start automatically on speak(). */
  autoStart = true;
  private listeners = new Set<() => void>();
  getVoices() { return this.voices as unknown as SpeechSynthesisVoice[]; }
  addEventListener(_t: string, f: () => void) { this.listeners.add(f); }
  removeEventListener(_t: string, f: () => void) { this.listeners.delete(f); }
  fireVoicesChanged() { this.listeners.forEach((f) => f()); }
  speak(u: FakeUtterance) { this.queue.push(u); this.spoken.push(u); if (this.autoStart && this.queue.length === 1) this.startHead(); }
  startHead() { const u = this.queue[0]; if (u) { this.speaking = true; u.onstart?.(); } }
  boundary(charIndex: number, charLength?: number) { this.queue[0]?.onboundary?.({ name: "word", charIndex, charLength }); }
  /** The current utterance ends normally; the next one starts. */
  finishHead() { const u = this.queue.shift(); this.speaking = this.queue.length > 0; u?.onend?.(); if (this.autoStart) this.startHead(); }
  cancel() { this.cancelled++; const q = this.queue; this.queue = []; this.speaking = false; q.forEach((u) => u.onerror?.({ error: "canceled" })); }
  pause() { this.paused++; }
  resume() { this.resumed++; }
}

export class FakeAudio {
  static instances: FakeAudio[] = [];
  static failPlay = false;
  src = ""; preload = ""; muted = false; currentTime = 0; playsInline = false;
  onplaying: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  playing = false;
  constructor() { FakeAudio.instances.push(this); }
  play() { if (FakeAudio.failPlay) return Promise.reject(new Error("NotAllowedError")); this.playing = true; queueMicrotask(() => this.onplaying?.()); return Promise.resolve(); }
  pause() { this.playing = false; }
  removeAttribute(a: string) { if (a === "src") this.src = ""; }
  load() {}
  end() { this.playing = false; this.onended?.(); }
}

/** Records every call the speech engines make on the lip sync. */
export class RecordingLipSync implements LipSyncService {
  calls: (string | [string, ...unknown[]])[] = [];
  clock: (() => number) | null = null;
  speaking = false;
  begin(text: string, rate: number, clock: () => number) { this.clock = clock; this.speaking = true; this.calls.push(["begin", text, rate]); }
  setTimeline(keys: VisemeKey[]) { this.calls.push(["timeline", keys.length]); }
  setWords(words: TimedWord[]) { this.calls.push(["words", words.length]); }
  word(i: number, l?: number) { this.calls.push(["word", i, l]); }
  end() { this.speaking = false; this.calls.push("end"); }
  frame(): LipFrame { return { weights: { sil: 1 }, viseme: "sil", open: 0 }; }
}

export const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
