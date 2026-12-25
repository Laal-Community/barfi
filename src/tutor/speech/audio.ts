// AudioPlaybackService for the cloud voice: one reused <audio> element (iOS lets an element that was started from a
// tap play again later without a tap), the real playback position for lip sync, replay of the last line, and mute
// bound to the shared AudioControls. Works on the website and inside the Android app's WebView.
import type { AudioPlaybackService, SpeakOutcome } from "../types";
import { audioControls, type AudioControls } from "./controls";

/** 0.1 s of silence (WAV), used to unlock playback from a tap on iOS. */
export const SILENT_WAV = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

type AudioCtor = new () => HTMLAudioElement;
const AudioC = (): AudioCtor | null => (globalThis as unknown as { Audio?: AudioCtor }).Audio ?? null;

export class HtmlAudioPlayback implements AudioPlaybackService {
  private el: HTMLAudioElement | null = null;
  private startedP: Promise<void> = Promise.resolve();
  private stopFn: (() => void) | null = null;
  private lastSrc: string | null = null;
  private unsub: () => void;
  constructor(private controls: AudioControls = audioControls) {
    this.unsub = controls.subscribe((m) => { if (this.el) this.el.muted = m; });
  }
  private element(): HTMLAudioElement | null {
    if (this.el) return this.el;
    const C = AudioC();
    if (!C) return null;
    const el = new C();
    el.preload = "auto";
    (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    this.el = el;
    return el;
  }
  /** Call from a tap (session start) so later lines can play on iOS. */
  unlock(): void {
    const el = this.element();
    if (!el || this.stopFn) return;
    try { el.muted = true; el.src = SILENT_WAV; void el.play().catch(() => {}).finally(() => { el.muted = this.controls.muted; }); } catch { /* ignore */ }
  }
  get last(): string | null { return this.lastSrc; }
  play(src: string): Promise<SpeakOutcome> {
    this.halt();
    const el = this.element();
    if (!el) return Promise.resolve("error");
    this.lastSrc = src;
    let onStart: () => void = () => {};
    this.startedP = new Promise<void>((r) => { onStart = r; });
    return new Promise<SpeakOutcome>((resolve) => {
      let done = false;
      const end = (o: SpeakOutcome) => {
        if (done) return; done = true;
        el.onplaying = el.onended = el.onerror = null;
        if (this.stopFn === stop) this.stopFn = null;
        onStart(); resolve(o);
      };
      const stop = () => { try { el.pause(); } catch { /* none */ } end("stopped"); };
      this.stopFn = stop;
      el.muted = this.controls.muted;
      el.onplaying = () => onStart();
      el.onended = () => end("done");
      el.onerror = () => end("error");
      el.src = src;
      try { el.currentTime = 0; } catch { /* not seekable yet */ }
      const p = el.play();
      if (p && typeof p.catch === "function") p.catch(() => end("error")); // autoplay blocked / bad audio
    });
  }
  /** Plays the last line again (the "replay" button). */
  replay(): Promise<SpeakOutcome> { return this.lastSrc ? this.play(this.lastSrc) : Promise.resolve("error"); }
  position(): number { return this.el?.currentTime ?? 0; }
  started(): Promise<void> { return this.startedP; }
  private halt() { const f = this.stopFn; this.stopFn = null; f?.(); }
  stop(): void { this.halt(); }
  dispose(): void { this.halt(); this.unsub(); if (this.el) { this.el.removeAttribute("src"); try { this.el.load(); } catch { /* none */ } } this.el = null; }
}
