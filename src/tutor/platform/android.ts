// Android implementations over the app's own BarfiVoice plugin (android/app/src/main/java/af/barfi/app/
// BarfiVoicePlugin.java): Android SpeechRecognizer for listening and Android TextToSpeech for speaking, with
// UtteranceProgressListener.onRangeStart word timing for lip sync. The WebView's Web Speech API is never used in the
// app (most Android WebViews have no speech recognition and no speechSynthesis). The plugin asks for RECORD_AUDIO at
// the first tap on the mic, takes audio focus while listening/speaking, and stops listening/speaking when the app goes
// to the background or another app (a call) takes the audio ("interrupted" event; "resumed" when the app is back).
// No dependency beyond @capacitor/core; the plugin is ~600 lines of Java in the app itself.
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { isNative } from "../../lib/platform";
import { SpeechError, type HearError, type Listening, type MicPermission, type RecognitionResult, type SpeechRecognitionService, type SpeechSynthesisService, type SpeakOutcome } from "../types";

type PermState = "granted" | "denied" | "prompt" | "prompt-with-rationale";
export interface NativeVoice { name: string; lang: string; quality: number; latency: number; network: boolean; installed: boolean }
export type TtsLanguageState = "available" | "missing-data" | "not-supported" | "unknown";

export interface VoicePlugin {
  isAvailable(): Promise<{ recognition: boolean; onDeviceRecognition?: boolean; tts: boolean }>;
  isLanguageAvailable(o: { lang: string }): Promise<{ tts: TtsLanguageState }>;
  getVoices(o: { lang?: string }): Promise<{ voices: NativeVoice[] }>;
  checkPermissions(): Promise<{ microphone: PermState }>;
  requestPermissions(): Promise<{ microphone: PermState }>;
  startListening(o: { lang: string; partial: boolean; maxResults: number; preferOffline: boolean }): Promise<{ matches: string[]; confidences: number[] }>;
  stopListening(): Promise<void>;
  cancelListening(): Promise<void>;
  speak(o: { text: string; lang: string; rate: number; pitch: number; id: string; voice?: string }): Promise<{ status: "done" | "stopped" | "error" }>;
  stop(): Promise<void>;
  addListener(ev: "partial", f: (e: { text: string }) => void): Promise<PluginListenerHandle>;
  addListener(ev: "micState", f: (e: { on: boolean }) => void): Promise<PluginListenerHandle>;
  addListener(ev: "ttsStart", f: (e: { id: string }) => void): Promise<PluginListenerHandle>;
  addListener(ev: "ttsRange", f: (e: { id: string; start: number; end: number }) => void): Promise<PluginListenerHandle>;
  addListener(ev: "interrupted", f: (e: { reason: string }) => void): Promise<PluginListenerHandle>;
  addListener(ev: "resumed", f: () => void): Promise<PluginListenerHandle>;
}

export const BarfiVoice = registerPlugin<VoicePlugin>("BarfiVoice");

/**
 * True when the tutor should use these Android implementations: inside the Android app with the BarfiVoice plugin
 * built in. Android Chrome (the website on a phone) is not native and keeps the web implementations.
 */
export function useNativeSpeech(): boolean {
  if (!isNative()) return false;
  try { return Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("BarfiVoice"); } catch { return false; }
}

/** Android SpeechRecognizer error names (the plugin rejects with them as the code) -> the tutor's error kinds. */
export function mapAndroidError(code: string | undefined): HearError {
  switch (code) {
    case "ERROR_INSUFFICIENT_PERMISSIONS": case "PERMISSION_DENIED": return "denied";
    case "ERROR_NO_MATCH": case "ERROR_SPEECH_TIMEOUT": return "nothing";
    case "ERROR_NETWORK": case "ERROR_NETWORK_TIMEOUT": case "ERROR_SERVER": case "ERROR_SERVER_DISCONNECTED": return "network";
    case "ERROR_RECOGNIZER_BUSY": case "ERROR_TOO_MANY_REQUESTS": return "busy";
    case "ERROR_CLIENT": case "CANCELLED": case "INTERRUPTED": return "interrupted";
    case "ERROR_LANGUAGE_NOT_SUPPORTED": case "ERROR_LANGUAGE_UNAVAILABLE": case "UNAVAILABLE": return "unsupported";
    default: return "other"; // ERROR_AUDIO, ERROR_CANNOT_CHECK_SUPPORT, unknown codes
  }
}

export const mapPermission = (p: string | undefined): MicPermission =>
  p === "granted" ? "granted" : p === "denied" ? "denied" : p === "prompt" || p === "prompt-with-rationale" ? "prompt" : "unknown";

/** The plugin's result -> the contract's: best match first, up to three alternatives, confidence when the engine gave one. */
export function toRecognitionResult(r: { matches?: string[]; confidences?: number[] } | null | undefined): RecognitionResult | null {
  const matches = (r?.matches ?? []).map((m) => (m ?? "").trim()).filter(Boolean);
  if (!matches.length) return null;
  const c = r?.confidences?.[0];
  // Android gives -1 (or 0 from some engines) when it has no score.
  return { text: matches[0], confidence: typeof c === "number" && c > 0 && c <= 1 ? c : null, alternatives: matches.slice(1, 4) };
}

let avail: Promise<{ recognition: boolean; tts: boolean }> | null = null;
const availability = () => (avail ??= BarfiVoice.isAvailable().catch(() => ({ recognition: false, tts: false })));

/** The voice and pitch Barfi speaks with on Android. voice: a name from nativeVoices(); unset = the best installed one. */
const voiceSettings: { voice?: string; pitch: number } = { pitch: 1.05 };
export function setNativeVoice(o: { voice?: string | null; pitch?: number }) {
  if (o.voice !== undefined) voiceSettings.voice = o.voice ?? undefined;
  if (typeof o.pitch === "number" && isFinite(o.pitch)) voiceSettings.pitch = Math.min(1.5, Math.max(0.7, o.pitch));
}
/** Installed TTS voices for a language ("en" or "en-US"), for a voice picker. */
export async function nativeVoices(lang = "en"): Promise<NativeVoice[]> {
  try { return (await BarfiVoice.getVoices({ lang })).voices ?? []; } catch { return []; }
}
/** Whether the phone's TTS engine can speak this language ("missing-data": the voice must be downloaded in settings). */
export async function nativeLanguageAvailable(lang: string): Promise<TtsLanguageState> {
  try { return (await BarfiVoice.isLanguageAvailable({ lang })).tts; } catch { return "unknown"; }
}

const online = () => (typeof navigator === "undefined" || navigator.onLine !== false);

export const nativeRecognition: SpeechRecognitionService = {
  kind: "android",
  available: async () => (await availability()).recognition,
  permission: async () => { try { return mapPermission((await BarfiVoice.checkPermissions()).microphone); } catch { return "unknown"; } },
  requestPermission: async () => { try { return (await BarfiVoice.requestPermissions()).microphone === "granted"; } catch { return false; } },
  listen({ lang, onPartial }): Listening {
    let handle: PluginListenerHandle | null = null;
    let aborted = false;
    const ready = onPartial
      ? BarfiVoice.addListener("partial", (e) => { if (!aborted) onPartial(e.text); }).then((h) => { handle = h; }, () => {})
      : Promise.resolve();
    const result = ready
      .then(() => {
        if (aborted) return null;
        // Offline recognition when the phone is offline (the plugin falls back online if it has no offline pack).
        return BarfiVoice.startListening({ lang: lang || "en-US", partial: !!onPartial, maxResults: 4, preferOffline: !online() })
          .then((r) => (aborted ? null : toRecognitionResult(r)));
      })
      .catch((e: { code?: string; message?: string }) => {
        const kind = mapAndroidError(e?.code ?? e?.message);
        if (aborted || kind === "nothing" || kind === "interrupted") return null;
        throw new SpeechError(kind, e?.message ?? kind);
      })
      .finally(() => { void handle?.remove(); });
    return {
      result,
      stop: () => { void BarfiVoice.stopListening().catch(() => {}); },
      abort: () => { aborted = true; void BarfiVoice.cancelListening().catch(() => {}); },
    };
  },
};

let seq = 0;
export const nativeSynthesis: SpeechSynthesisService = {
  kind: "android",
  available: async () => (await availability()).tts,
  async speak(text, { rate, lang, lipsync, onStart, onWord, onEnd }): Promise<SpeakOutcome> {
    const id = `u${++seq}`;
    let t0 = 0;
    const clock = () => (t0 ? (performance.now() - t0) / 1000 : 0);
    let hs: PluginListenerHandle[] = [];
    let outcome: SpeakOutcome = "error";
    try {
      hs = await Promise.all([
        BarfiVoice.addListener("ttsStart", (e) => {
          if (e.id !== id || t0) return;
          t0 = performance.now();
          lipsync.begin(text, rate, clock);
          onStart?.();
        }),
        // onRangeStart: the engine is about to speak text[start, end) (Android 8+; engines without it leave the
        // lip sync on its estimated plan from begin()).
        BarfiVoice.addListener("ttsRange", (e) => {
          if (e.id !== id) return;
          lipsync.word(e.start, e.end - e.start);
          onWord?.(e.start, e.end - e.start);
        }),
      ]);
      const r = await BarfiVoice.speak({ text, lang: lang || "en-US", rate, pitch: voiceSettings.pitch, id, ...(voiceSettings.voice ? { voice: voiceSettings.voice } : {}) });
      outcome = r.status === "done" || r.status === "stopped" ? r.status : "error";
    } catch { outcome = "error"; }
    finally { lipsync.end(); hs.forEach((h) => void h.remove()); }
    onEnd?.(outcome);
    return outcome;
  },
  stop() { void BarfiVoice.stop().catch(() => {}); },
};

function on<E>(ev: "interrupted" | "resumed" | "micState", f: (e: E) => void): () => void {
  let h: PluginListenerHandle | null = null, gone = false;
  void (BarfiVoice.addListener as (ev: string, f: (e: E) => void) => Promise<PluginListenerHandle>)(ev, f)
    .then((x) => { h = x; if (gone) void x.remove(); }, () => {});
  return () => { gone = true; void h?.remove(); };
}
/** Calls back when Android stopped the mic/voice: "background" (app left), "focus" (a call or another app's audio). */
export const onNativeInterrupted = (f: (reason: string) => void) => on<{ reason: string }>("interrupted", (e) => f(e.reason));
/** Calls back when the app is in front again (nothing restarts by itself; the page offers "continue"). */
export const onNativeResumed = (f: () => void) => on<void>("resumed", () => f());
/** The microphone really is on (true) / off (false), for the red "mic on" indicator. */
export const onNativeMicState = (f: (on: boolean) => void) => on<{ on: boolean }>("micState", (e) => f(!!e.on));
