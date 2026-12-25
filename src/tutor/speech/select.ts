// Platform selector: picks the speech implementations for this device behind the shared contract.
//
//                     listening (STT)                         speaking (TTS)
//   Android app       BarfiVoice plugin: SpeechRecognizer     cloud voice if the server has one, else TextToSpeech
//                     (src/tutor/platform/android.ts, Agent 6)  (native plugin; Web Speech is never used in the WebView)
//   website           Web Speech recognition (recognition.ts) cloud voice if the server has one, else speechSynthesis
//   no recognition    typed input (typed.ts)                   no voice at all -> transcript only (UI says so)
//
// The cloud voice always has the device voice behind it: a failed cloud line is spoken by the device instead, and
// after two failures in a row the session stays on the device voice. Every voice gets "replay" (cloud: the cached
// audio; device: the same line spoken again) and the shared mute (controls.ts).
import type { SpeakOptions, SpeakOutcome, SpeechRecognitionService, SpeechSynthesisService, TutorConversationService } from "../types";
import { audioControls, type AudioControls } from "./controls";
import { HtmlAudioPlayback } from "./audio";
import { cloudSynthesis, type CloudSynthesis } from "./cloud";
import { detectCapabilities, type WebSpeechCapabilities } from "./env";
import { webRecognition } from "./recognition";
import { webSynthesis } from "./synthesis";
import { createTypedInput, type TypedInput } from "./typed";

export interface NativeSpeech { nativeRecognition: SpeechRecognitionService; nativeSynthesis: SpeechSynthesisService }

/** A voice with replay. */
export interface TutorVoice extends SpeechSynthesisService {
  replay(opts: SpeakOptions): Promise<SpeakOutcome>;
  /** Which engine spoke the last line. */
  readonly lastEngine: SpeechSynthesisService["kind"] | null;
}

export interface SpeechStack {
  platform: "web" | "android";
  /** Voice input when available, else the typed input. */
  recognition: SpeechRecognitionService;
  /** Always present: the text box fallback (also usable next to the mic). */
  typed: TypedInput;
  inputMode: "voice" | "typed";
  voice: TutorVoice;
  voiceMode: "cloud" | "device" | "none";
  playback: HtmlAudioPlayback;
  controls: AudioControls;
  capabilities: WebSpeechCapabilities;
}

export interface SelectOptions {
  /** Inside the Android app (lib/platform isNative()). */
  native: boolean;
  /** Loads the Android plugin wrappers (default: dynamic import of ../platform/android). */
  loadNative?: () => Promise<NativeSpeech>;
  /** The server offers a cloud voice (TutorConversationService.status().tts). */
  cloudAvailable?: boolean;
  /** The learner's choice; default true when the server has one. */
  preferCloud?: boolean;
  api?: TutorConversationService;
  token?: () => string | null;
  controls?: AudioControls;
  /** Overrides for tests. */
  web?: { recognition?: SpeechRecognitionService; synthesis?: SpeechSynthesisService };
}

const silent: SpeechSynthesisService = { kind: "none", available: async () => false, speak: async (_t, o) => { o.onEnd?.("error"); return "error"; }, stop() {} };

/** Cloud first, device behind it. Exported for tests. */
export function withFallback(cloud: CloudSynthesis | null, device: SpeechSynthesisService): TutorVoice {
  let failures = 0, lastEngine: SpeechSynthesisService["kind"] | null = null, lastText: string | null = null;
  const useCloud = () => !!cloud && failures < 2;
  const viaDevice = async (text: string, opts: SpeakOptions) => { lastEngine = device.kind; return device.speak(text, opts); };
  return {
    kind: cloud ? "cloud" : device.kind,
    get lastEngine() { return lastEngine; },
    available: async () => (cloud ? true : device.available()),
    async speak(text, opts) {
      lastText = text;
      if (useCloud()) {
        lastEngine = "cloud";
        // Hold onEnd back so an error that falls back to the device does not end the turn twice.
        const out = await cloud!.speak(text, { ...opts, onEnd: undefined });
        if (out !== "error") { failures = 0; opts.onEnd?.(out); return out; }
        failures++;
      }
      return viaDevice(text, opts);
    },
    async replay(opts) {
      if (lastEngine === "cloud" && cloud?.lastText) { return cloud.replay(opts.lipsync); }
      if (!lastText) return "error";
      return viaDevice(lastText, opts);
    },
    stop() { cloud?.stop(); device.stop(); },
  };
}

export async function selectSpeech(o: SelectOptions): Promise<SpeechStack> {
  const capabilities = detectCapabilities();
  const controls = o.controls ?? audioControls;
  const typed = createTypedInput();
  const playback = new HtmlAudioPlayback(controls);

  let recognition: SpeechRecognitionService | null = null;
  let device: SpeechSynthesisService | null = null;
  if (o.native) {
    try {
      const n = await (o.loadNative ?? (() => import("../platform/android") as Promise<NativeSpeech>))();
      if (await n.nativeRecognition.available().catch(() => false)) recognition = n.nativeRecognition;
      if (await n.nativeSynthesis.available().catch(() => false)) device = n.nativeSynthesis;
    } catch { /* plugin missing in this build: fall through to typed / cloud */ }
  } else {
    const rec = o.web?.recognition ?? webRecognition;
    const syn = o.web?.synthesis ?? webSynthesis;
    if (await rec.available().catch(() => false)) recognition = rec;
    if (await syn.available().catch(() => false)) device = syn;
  }

  const wantCloud = !!o.cloudAvailable && o.preferCloud !== false && !!o.api && !!o.token && capabilities.audioElement;
  const cloud = wantCloud ? cloudSynthesis(o.api!, o.token!, playback, controls) : null;
  const voice = withFallback(cloud, device ?? silent);

  return {
    platform: o.native ? "android" : "web",
    recognition: recognition ?? typed,
    typed,
    inputMode: recognition ? "voice" : "typed",
    voice,
    voiceMode: cloud ? "cloud" : device ? "device" : "none",
    playback,
    controls,
    capabilities,
  };
}
