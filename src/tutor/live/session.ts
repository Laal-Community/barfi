// The Live call controller: one Gemini Live session wired to the microphone, the speaker and Barfi's lip sync.
// It tells the tutor screen when Barfi starts and finishes a turn (the same speaking / learner's-turn states the
// recorded-turn flow uses, so the avatar looks and moves the same) and, when anything goes wrong (quota/429,
// unavailable, timeout, network), reports `failed` once with what was pending, so the tutor can carry on with the
// recorded-turn flow mid-call. Texts are held only for this call's screen; nothing is saved.
import { LIVE_CALL_CONNECTED } from "../../../api/_lib/tutor/liveCues";
import type { LiveCallLike } from "./call";
import { LiveCallError } from "./call";
import type { MicLike, PlayerLike } from "./audio";
import { LiveLipFeed } from "./lip";
import { base64ToFloat, pcmToBase64, rateOf } from "./pcm";
import type { LiveFailKind } from "./protocol";

export interface LiveSessionEvents {
  /** Barfi's voice started (first audio of a turn): show the speaking state. */
  speaking(): void;
  /** Barfi's turn has fully played: the learner's turn (the microphone is open again). */
  turnDone(t: { learner: string; barfi: string }): void;
  /** Running captions. */
  barfiText(text: string): void;
  learnerText(text: string): void;
  /** Once; the call is already closed. `learner` = words heard that Barfi did not answer yet. */
  failed(kind: LiveFailKind, pending: { learner: string; barfi: string; barfiSpoke: boolean; started: boolean }): void;
  /** Measurements (ms): `from` = what the delay is counted from. */
  latency?(ms: number, from: "cue" | "speech-end"): void;
}

export interface LiveSessionDeps {
  call: LiveCallLike;
  player: PlayerLike;
  mic: MicLike;
  lip: LiveLipFeed;
  now(): number;
  setTimer(f: () => void, ms: number): unknown;
  clearTimer(t: unknown): void;
}

/** No audio this long after a cue / the learner's words → the call counts as failed (timeout). */
export const FIRST_AUDIO_TIMEOUT_MS = 9000;
/** Mic level that counts as the learner speaking (for the reply latency only). */
const VOICE_LEVEL = 0.02;

export class LiveSession {
  private speakingNow = false;
  private micOpen = false;
  private started = false;
  private over = false;
  private learnerBuf = "";
  private barfiBuf = "";
  private waitSince: number | null = null;
  private waitFrom: "cue" | "speech-end" = "cue";
  private watchdog: unknown = null;
  private drainTimer: unknown = null;
  private lastVoiceAt = 0;
  private muted = false;
  /** The learner's turn may use the microphone (the screen's state). */
  private allowMic = false;

  constructor(private d: LiveSessionDeps, private ev: LiveSessionEvents) {
    d.call.onEvent = (e) => {
      if (this.over) return;
      switch (e.type) {
        case "audio": this.audio(e.data, e.mime); break;
        case "barfiText": this.barfiBuf += e.text; this.ev.barfiText(this.barfiBuf.trim()); break;
        case "learnerText": this.learnerBuf += e.text; this.ev.learnerText(this.learnerBuf.trim()); break;
        case "turnComplete": this.turnComplete(); break;
        case "interrupted": this.d.player.flush(); this.d.lip.stop(); this.speakingNow = false; break;
        default: break;
      }
    };
    d.call.onFail = (kind) => this.fail(kind);
    d.mic.onChunk = (pcm, level) => {
      if (this.over || !this.micOpen) return;
      if (level > VOICE_LEVEL) this.lastVoiceAt = this.d.now();
      this.d.call.sendAudio(pcmToBase64(pcm));
    };
  }

  /** Connect and let Barfi open the call. Rejects (after cleaning up) with the failure kind. */
  async start(): Promise<void> {
    try { await this.d.call.connect(); }
    catch (e) {
      const kind = e instanceof LiveCallError ? e.kind : "network";
      this.close();
      throw new LiveCallError(kind);
    }
    if (this.over) return;
    this.started = true;
    this.cue(LIVE_CALL_CONNECTED);
  }

  /** A text cue or typed line from the learner (Barfi answers it). */
  cue(text: string, answer = true) {
    if (this.over) return;
    this.d.call.sendText(text, answer);
    if (answer) this.expectAudio("cue");
  }

  /** The screen allows the microphone (learner's turn) or not (paused, ending). */
  setMicAllowed(on: boolean) { this.allowMic = on; this.syncMic(); }
  setMuted(m: boolean) { this.muted = m; this.d.player.setMuted(m); }
  get isMuted() { return this.muted; }

  private syncMic() {
    const open = this.allowMic && !this.speakingNow && this.started && !this.over;
    if (open === this.micOpen) return;
    this.micOpen = open;
    this.d.mic.setEnabled(open);
    if (!open && this.started && !this.over) this.d.call.audioEnd();
  }

  private expectAudio(from: "cue" | "speech-end") {
    this.waitSince = this.d.now();
    this.waitFrom = from;
    if (this.watchdog) this.d.clearTimer(this.watchdog);
    this.watchdog = this.d.setTimer(() => { if (!this.speakingNow && this.waitSince !== null) this.fail("timeout"); }, FIRST_AUDIO_TIMEOUT_MS);
  }

  private audio(data: string, mime: string) {
    const x = base64ToFloat(data);
    if (!x.length) return;
    if (!this.speakingNow) {
      this.speakingNow = true;
      if (this.watchdog) { this.d.clearTimer(this.watchdog); this.watchdog = null; }
      const from = this.waitSince !== null ? this.waitFrom : this.lastVoiceAt ? "speech-end" : "cue";
      const since = this.waitSince ?? (this.lastVoiceAt || null);
      if (since !== null) this.ev.latency?.(this.d.now() - since, from);
      this.waitSince = null;
      this.syncMic();
      this.d.lip.start(() => this.d.player.clock());
      this.ev.speaking();
    }
    const rate = rateOf(mime);
    const at = this.d.player.enqueue(x, rate);
    this.d.lip.push(x, rate, at);
  }

  private turnComplete() {
    if (!this.speakingNow) return; // a turn without audio (nothing to wait for)
    const wait = Math.max(0, (this.d.player.endsAt() - this.d.player.clock()) * 1000) + 80;
    if (this.drainTimer) this.d.clearTimer(this.drainTimer);
    this.drainTimer = this.d.setTimer(() => {
      this.drainTimer = null;
      if (this.over) return;
      this.d.lip.stop();
      this.speakingNow = false;
      const t = { learner: this.learnerBuf.trim(), barfi: this.barfiBuf.trim() };
      this.learnerBuf = ""; this.barfiBuf = "";
      this.lastVoiceAt = 0;
      this.syncMic();
      this.ev.turnDone(t);
    }, wait);
  }

  private fail(kind: LiveFailKind) {
    if (this.over) return;
    const pending = { learner: this.learnerBuf.trim(), barfi: this.barfiBuf.trim(), barfiSpoke: this.speakingNow, started: this.started };
    this.close();
    this.ev.failed(kind, pending);
  }

  /** End the call (no failure event). Safe to call twice. */
  close() {
    if (this.over) return;
    this.over = true;
    if (this.watchdog) this.d.clearTimer(this.watchdog);
    if (this.drainTimer) this.d.clearTimer(this.drainTimer);
    this.micOpen = false;
    try { this.d.mic.close(); } catch { /* ignore */ }
    try { this.d.call.close(); } catch { /* ignore */ }
    try { this.d.player.close(); } catch { /* ignore */ }
    this.d.lip.stop();
    this.learnerBuf = ""; this.barfiBuf = "";
  }
  get closed() { return this.over; }
}

/**
 * What the recorded-turn flow does when a Live call fails (pure, tested):
 *  - before Barfi said anything → fetch the opening line (intro) and speak it;
 *  - the learner had just said something Barfi did not answer → send those words as a turn;
 *  - otherwise → it is the learner's turn (listen again when hands-free).
 */
export function fallbackPlan(p: { started: boolean; spokeTurns: number; learner: string }): { do: "intro" } | { do: "send"; text: string } | { do: "listen" } {
  if (p.spokeTurns === 0 && !p.learner) return { do: "intro" };
  if (p.learner.trim()) return { do: "send", text: p.learner.trim() };
  return { do: "listen" };
}
