// Android implementations over the app's own BarfiVoice plugin (android/app/src/main/java/af/barfi/app/
// BarfiVoicePlugin.java): Android SpeechRecognizer for listening and Android TextToSpeech for speaking, with
// UtteranceProgressListener.onRangeStart word timing for lip sync. The WebView's Web Speech API is never used in the
// app (most Android WebViews have no speech recognition and no speechSynthesis). The plugin asks for RECORD_AUDIO at
// the first tap on the mic, holds audio focus while Barfi talks, and stops listening/speaking when the app goes to
// the background (the "interrupted" event).
import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { SpeechError, type HearError, type Listening, type MicPermission, type SpeechRecognitionService, type SpeechSynthesisService, type SpeakOutcome } from "../types";

interface VoicePlugin {
  isAvailable(): Promise<{ recognition: boolean; tts: boolean }>;
  checkPermissions(): Promise<{ microphone: "granted" | "denied" | "prompt" | "prompt-with-rationale" }>;
  requestPermissions(): Promise<{ microphone: "granted" | "denied" | "prompt" | "prompt-with-rationale" }>;
  startListening(o: { lang: string; partial: boolean; maxResults: number }): Promise<{ matches: string[]; confidences: number[] }>;
  stopListening(): Promise<void>;
  cancelListening(): Promise<void>;
  speak(o: { text: string; lang: string; rate: number; pitch: number; id: string }): Promise<{ status: "done" | "stopped" | "error" }>;
  stop(): Promise<void>;
  addListener(ev: "partial", f: (e: { text: string }) => void): Promise<PluginListenerHandle>;
  addListener(ev: "ttsStart", f: (e: { id: string }) => void): Promise<PluginListenerHandle>;
  addListener(ev: "ttsRange", f: (e: { id: string; start: number; end: number }) => void): Promise<PluginListenerHandle>;
  addListener(ev: "interrupted", f: (e: { reason: string }) => void): Promise<PluginListenerHandle>;
}

export const BarfiVoice = registerPlugin<VoicePlugin>("BarfiVoice");

/** Android SpeechRecognizer error codes (as the plugin rejects with them) -> the tutor's error kinds. */
export function mapAndroidError(code: string | undefined): HearError {
  switch (code) {
    case "ERROR_INSUFFICIENT_PERMISSIONS": case "PERMISSION_DENIED": return "denied";
    case "ERROR_NO_MATCH": case "ERROR_SPEECH_TIMEOUT": return "nothing";
    case "ERROR_NETWORK": case "ERROR_NETWORK_TIMEOUT": case "ERROR_SERVER": case "ERROR_SERVER_DISCONNECTED": return "network";
    case "ERROR_RECOGNIZER_BUSY": case "ERROR_TOO_MANY_REQUESTS": return "busy";
    case "ERROR_CLIENT": case "CANCELLED": case "INTERRUPTED": return "interrupted";
    case "ERROR_LANGUAGE_NOT_SUPPORTED": case "ERROR_LANGUAGE_UNAVAILABLE": case "UNAVAILABLE": return "unsupported";
    default: return "other";
  }
}

const mapPerm = (p: string): MicPermission => (p === "granted" ? "granted" : p === "denied" ? "denied" : "prompt");

let avail: Promise<{ recognition: boolean; tts: boolean }> | null = null;
const availability = () => (avail ??= BarfiVoice.isAvailable().catch(() => ({ recognition: false, tts: false })));

export const nativeRecognition: SpeechRecognitionService = {
  kind: "android",
  available: async () => (await availability()).recognition,
  permission: async () => { try { return mapPerm((await BarfiVoice.checkPermissions()).microphone); } catch { return "unknown"; } },
  requestPermission: async () => { try { return (await BarfiVoice.requestPermissions()).microphone === "granted"; } catch { return false; } },
  listen({ lang, onPartial }): Listening {
    let handle: PluginListenerHandle | null = null;
    let aborted = false;
    void BarfiVoice.addListener("partial", (e) => onPartial?.(e.text)).then((h) => { handle = h; if (aborted) void h.remove(); });
    const result = BarfiVoice.startListening({ lang, partial: true, maxResults: 4 })
      .then((r) => {
        if (aborted) return null;
        const text = (r.matches?.[0] ?? "").trim();
        if (!text) return null;
        const c = r.confidences?.[0];
        return { text, confidence: typeof c === "number" && c >= 0 ? c : null, alternatives: (r.matches ?? []).slice(1, 4) };
      })
      .catch((e: { code?: string; message?: string }) => {
        const kind = mapAndroidError(e?.code ?? e?.message);
        if (aborted || kind === "nothing" || kind === "interrupted") return null;
        throw new SpeechError(kind);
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
  async speak(text, { rate, lang, lipsync }): Promise<SpeakOutcome> {
    const id = `u${++seq}`;
    let t0 = 0;
    const clock = () => (t0 ? (performance.now() - t0) / 1000 : 0);
    const hs = await Promise.all([
      BarfiVoice.addListener("ttsStart", (e) => { if (e.id === id) { t0 = performance.now(); lipsync.begin(text, rate, clock); } }),
      // onRangeStart: the engine is about to speak text[start, end) (Android 8+, most engines)
      BarfiVoice.addListener("ttsRange", (e) => { if (e.id === id) lipsync.word(e.start, e.end - e.start); }),
    ]);
    try {
      const r = await BarfiVoice.speak({ text, lang, rate, pitch: 1.05, id });
      return r.status;
    } catch { return "error"; }
    finally { lipsync.end(); hs.forEach((h) => void h.remove()); }
  },
  stop() { void BarfiVoice.stop().catch(() => {}); },
};

/** Calls back when Android interrupts audio (app to the background, a phone call, another app taking audio focus). */
export function onNativeInterrupted(f: (reason: string) => void): () => void {
  let h: PluginListenerHandle | null = null, gone = false;
  void BarfiVoice.addListener("interrupted", (e) => f(e.reason)).then((x) => { h = x; if (gone) void x.remove(); });
  return () => { gone = true; void h?.remove(); };
}
