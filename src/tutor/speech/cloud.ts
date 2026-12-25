// The optional cloud voice. The server (api/tutor.ts action "tts", api/_lib/tts.ts; Agent 7) holds the provider key
// and returns the audio plus, when the provider gives them, exact word times and/or a viseme timeline; this file
// plays it through AudioPlaybackService and drives the lip sync from the audio element's REAL playback position.
// Off unless the server says tts: true; every failure falls back to the device voice (select.ts).
//
// ── Contract proposal for the server (docs/tutor-speech-providers.md §5) ──────────────────────────────────────────
// POST /api/tutor  { action: "tts", token, text, rate, voice? }
//   200 { mime: "audio/mpeg", audio: <base64>, words: TimedWord[] | null, visemes: VisemeKey[] | null,
//         provider: "google" | "azure" | "polly" | "elevenlabs", voice: string, chars: number }
//   400 bad-request · 410 session-over · 413 too-long · 429 rate-limited/busy · 503 not-configured · 502 provider-failed
// `visemes` is NEW (types.ts tts() today returns { mime, audio, words }); until the lead adds it to the contract this
// client reads it defensively. Times are seconds from the first audio sample.
import type { AudioPlaybackService, SpeakOutcome, SpeechSynthesisService, TimedWord, TutorConversationService, Viseme, VisemeKey } from "../types";
import { VISEMES } from "../types";
import { audioControls, type AudioControls } from "./controls";
import { HtmlAudioPlayback } from "./audio";
import { clampRate } from "./synthesis";

export const MAX_TTS_CHARS = 600;
export type CloudProvider = "google" | "azure" | "polly" | "elevenlabs" | "aura";
export interface CloudTtsRequest { action: "tts"; token: string; text: string; rate: number; voice?: string }
export interface CloudTtsResponse { mime: string; audio: string; words: TimedWord[] | null; visemes?: VisemeKey[] | null; provider?: CloudProvider; voice?: string; chars?: number }

const isViseme = (v: unknown): v is Viseme => typeof v === "string" && (VISEMES as readonly string[]).includes(v);
const num = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null);

/** Defensive parse of the server's answer: drops malformed timings instead of failing the whole line. */
export function parseCloudTts(j: unknown): CloudTtsResponse | null {
  if (!j || typeof j !== "object") return null;
  const o = j as Record<string, unknown>;
  if (typeof o.audio !== "string" || !o.audio || typeof o.mime !== "string" || !/^audio\//.test(o.mime)) return null;
  const words = Array.isArray(o.words)
    ? (o.words as unknown[]).flatMap((w) => { const x = w as Record<string, unknown>; const s = num(x?.start); return typeof x?.text === "string" && s !== null ? [{ text: x.text, start: s, ...(num(x.dur) !== null ? { dur: num(x.dur)! } : {}) }] : []; })
    : null;
  const visemes = Array.isArray(o.visemes)
    ? (o.visemes as unknown[]).flatMap((k) => { const x = k as Record<string, unknown>; const t = num(x?.t); return t !== null && isViseme(x?.v) ? [{ t, v: x.v }] : []; }).sort((a, b) => a.t - b.t)
    : null;
  return {
    mime: o.mime, audio: o.audio,
    words: words && words.length ? words : null,
    visemes: visemes && visemes.length ? visemes : null,
    provider: typeof o.provider === "string" ? (o.provider as CloudProvider) : undefined,
    voice: typeof o.voice === "string" ? o.voice : undefined,
    chars: num(o.chars) ?? undefined,
  };
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

type UrlApi = { createObjectURL(b: Blob): string; revokeObjectURL(u: string): void };
const urls = (): UrlApi | null => { const U = (globalThis as unknown as { URL?: UrlApi }).URL; return U && typeof U.createObjectURL === "function" ? U : null; };
function toUrl(b64: string, mime: string): string {
  const u = urls();
  if (u && typeof Blob === "function") return u.createObjectURL(new Blob([base64ToBytes(b64) as BlobPart], { type: mime }));
  return `data:${mime};base64,${b64}`;
}

export interface CloudSynthesis extends SpeechSynthesisService {
  /** Plays the last line again from the cached audio (no second request, no second charge). */
  replay(lipsync: Parameters<SpeechSynthesisService["speak"]>[1]["lipsync"]): Promise<SpeakOutcome>;
  readonly lastText: string | null;
}

/** A cloud voice for one session (the server only voices lines for a live session token). */
export function cloudSynthesis(api: TutorConversationService, token: () => string | null, player: AudioPlaybackService = new HtmlAudioPlayback(), _controls: AudioControls = audioControls): CloudSynthesis {
  let run = 0;
  let last: { text: string; rate: number; url: string; words: TimedWord[] | null; visemes: VisemeKey[] | null } | null = null;
  const forget = () => { if (last && last.url.startsWith("blob:")) urls()?.revokeObjectURL(last.url); last = null; };

  async function play(text: string, rate: number, url: string, words: TimedWord[] | null, visemes: VisemeKey[] | null, opts: Parameters<SpeechSynthesisService["speak"]>[1], id: number): Promise<SpeakOutcome> {
    const playing = player.play(url);
    await player.started();
    if (id === run) {
      opts.lipsync.begin(text, rate, () => player.position());
      if (visemes?.length) opts.lipsync.setTimeline(visemes);
      else if (words?.length) opts.lipsync.setWords(words);
      opts.onStart?.();
    }
    const out = await playing;
    opts.lipsync.end();
    opts.onEnd?.(out);
    return out;
  }

  return {
    kind: "cloud",
    get lastText() { return last?.text ?? null; },
    available: async () => typeof (globalThis as { Audio?: unknown }).Audio === "function",
    async speak(text, opts) {
      const id = ++run;
      player.stop();
      const tk = token();
      const rate = clampRate(opts.rate);
      if (!tk || !text.trim()) { opts.onEnd?.("error"); return "error"; }
      const r = await api.tts({ token: tk, text: text.slice(0, MAX_TTS_CHARS), rate });
      if (id !== run) { opts.onEnd?.("stopped"); return "stopped"; }
      const parsed = r.ok ? parseCloudTts(r.value) : null;
      if (!parsed) { opts.onEnd?.("error"); return "error"; }
      forget();
      const url = toUrl(parsed.audio, parsed.mime);
      last = { text, rate, url, words: parsed.words, visemes: parsed.visemes ?? null };
      return play(text, rate, url, last.words, last.visemes, opts, id);
    },
    async replay(lipsync) {
      if (!last) return "error";
      const id = ++run;
      player.stop();
      return play(last.text, last.rate, last.url, last.words, last.visemes, { rate: last.rate, lang: "en-US", lipsync }, id);
    },
    stop() { run++; player.stop(); },
  };
}
