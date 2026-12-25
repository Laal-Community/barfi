// Browser audio for the Gemini Live call: the microphone as 16 kHz PCM blocks, and gapless playback of the model's
// 24 kHz PCM with a real playback clock for lip sync. Web Audio only; nothing is recorded or kept: each block is sent
// or played and dropped.
import { MIC_RATE, OUT_RATE, rms, toPcm16k } from "./pcm";

export interface PlayerLike {
  /** Schedule a block; returns when it starts (seconds on clock()). */
  enqueue(x: Float32Array, rate: number): number;
  clock(): number;
  /** Seconds on clock() when everything scheduled has played. */
  endsAt(): number;
  flush(): void;
  setMuted(m: boolean): void;
  close(): void;
}

export interface MicLike {
  /** Blocks of 16 kHz PCM with their loudness, only while enabled. */
  onChunk: (pcm: Int16Array, level: number) => void;
  setEnabled(on: boolean): void;
  close(): void;
}

type ACtor = typeof AudioContext;
const AC = (): ACtor | null => (typeof window === "undefined" ? null : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: ACtor }).webkitAudioContext ?? null));

/** Can this browser / WebView run a Live call at all? */
export function liveAudioSupported(): boolean {
  return !!AC() && typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof WebSocket !== "undefined";
}

export class WebPlayer implements PlayerLike {
  private ctx: AudioContext;
  private gain: GainNode;
  private next = 0;
  private sources = new Set<AudioBufferSourceNode>();

  constructor(ctx?: AudioContext) {
    const C = AC();
    if (!ctx && !C) throw new Error("no Web Audio");
    this.ctx = ctx ?? new C!();
    this.gain = this.ctx.createGain();
    this.gain.connect(this.ctx.destination);
  }

  /** Call inside the learner's tap (iOS/Safari keep a context suspended until then). */
  unlock() { void this.ctx.resume().catch(() => {}); }

  enqueue(x: Float32Array, rate = OUT_RATE): number {
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    const buf = this.ctx.createBuffer(1, x.length, rate);
    buf.getChannelData(0).set(x);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.gain);
    const at = Math.max(this.ctx.currentTime + 0.04, this.next);
    src.start(at);
    this.next = at + buf.duration;
    this.sources.add(src);
    src.onended = () => this.sources.delete(src);
    return at;
  }
  /** Decodes a whole encoded line (MP3) to mono samples, for a voice that can't stream PCM. */
  decode(bytes: Uint8Array): Promise<{ x: Float32Array; rate: number }> {
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    return new Promise((resolve, reject) => {
      const ok = (b: AudioBuffer) => resolve({ x: b.getChannelData(0).slice(), rate: b.sampleRate });
      // old Safari only has the callback form
      const p = this.ctx.decodeAudioData(ab, ok, reject) as Promise<AudioBuffer> | undefined;
      if (p && typeof p.then === "function") p.then(ok, reject);
    });
  }
  clock() { return this.ctx.currentTime; }
  endsAt() { return this.next; }
  flush() { for (const s of this.sources) { try { s.stop(); } catch { /* already ended */ } } this.sources.clear(); this.next = 0; }
  setMuted(m: boolean) { this.gain.gain.value = m ? 0 : 1; }
  close() { this.flush(); void this.ctx.close().catch(() => {}); }
}

// The microphone tap: an AudioWorklet that hands over each 128-sample render block (ScriptProcessor where there is none).
const WORKLET = `class Tap extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('barfi-mic-tap',Tap)`;

export class WebMic implements MicLike {
  onChunk: (pcm: Int16Array, level: number) => void = () => {};
  private enabled = false;
  private pending: Float32Array[] = [];
  private pendingLen = 0;
  private constructor(private ctx: AudioContext, private stream: MediaStream, private nodes: AudioNode[]) {}

  /** Opens the microphone (asks for permission). Rejects when it is denied or missing. */
  static async open(): Promise<WebMic> {
    const C = AC();
    if (!C || !navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    const ctx = new C();
    const src = ctx.createMediaStreamSource(stream);
    const mic = new WebMic(ctx, stream, [src]);
    const feed = (block: Float32Array) => mic.take(block);
    try {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
      await ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const node = new AudioWorkletNode(ctx, "barfi-mic-tap");
      node.port.onmessage = (e) => feed(e.data as Float32Array);
      src.connect(node);
      mic.nodes.push(node);
    } catch {
      const sp = ctx.createScriptProcessor(4096, 1, 1);
      sp.onaudioprocess = (e) => feed(new Float32Array(e.inputBuffer.getChannelData(0)));
      const mute = ctx.createGain(); mute.gain.value = 0;
      src.connect(sp); sp.connect(mute); mute.connect(ctx.destination);
      mic.nodes.push(sp, mute);
    }
    void ctx.resume().catch(() => {});
    return mic;
  }

  /** ~100 ms blocks (the Live API's recommended chunk size is 20–100 ms). */
  private take(block: Float32Array) {
    if (!this.enabled) return;
    this.pending.push(block); this.pendingLen += block.length;
    if (this.pendingLen < this.ctx.sampleRate / 10) return;
    const all = new Float32Array(this.pendingLen);
    let o = 0;
    for (const b of this.pending) { all.set(b, o); o += b.length; }
    this.pending = []; this.pendingLen = 0;
    this.onChunk(toPcm16k(all, this.ctx.sampleRate), rms(all));
  }

  /** Off = the track is muted and nothing is sent (the microphone is never live while Barfi speaks). */
  setEnabled(on: boolean) {
    this.enabled = on;
    for (const t of this.stream.getAudioTracks()) t.enabled = on;
    if (!on) { this.pending = []; this.pendingLen = 0; }
  }
  close() {
    this.enabled = false;
    for (const t of this.stream.getTracks()) t.stop();
    for (const n of this.nodes) { try { n.disconnect(); } catch { /* ignore */ } }
    void this.ctx.close().catch(() => {});
  }
}

export { MIC_RATE };
