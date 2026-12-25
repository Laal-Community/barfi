// Platform compatibility layer: picks the tutor's services for where it runs. The screen calls tutorPlatform() and
// never checks the platform itself.
//   Website:     Web Speech recognition (where the browser has it, else typing) + browser speechSynthesis, or the
//                server's cloud voice when configured and chosen.
//   Android app: BarfiVoice native plugin (SpeechRecognizer + TextToSpeech); the WebView's Web Speech is not used.
import { isNative } from "../../lib/platform";
import { httpTutor } from "../conversation";
import { cloudSynthesis } from "../speech/cloud";
import { webRecognition, webSynthesis } from "../speech/web";
import { nativeRecognition, nativeSynthesis, onNativeInterrupted } from "./android";
import type { SpeakOutcome, SpeechRecognitionService, SpeechSynthesisService, TutorConversationService, TutorProgressService } from "../types";

export const noRecognition: SpeechRecognitionService = {
  kind: "none", available: async () => false, permission: async () => "unknown", requestPermission: async () => false,
  listen: () => ({ result: Promise.resolve(null), stop() {}, abort() {} }),
};
export const noSynthesis: SpeechSynthesisService = { kind: "none", available: async () => false, speak: async (): Promise<SpeakOutcome> => "error", stop() {} };

export interface TutorPlatform {
  native: boolean;
  api: TutorConversationService;
  recognition: SpeechRecognitionService;
  /** The device voice (always tried when the cloud voice is off or fails). */
  deviceVoice: SpeechSynthesisService;
  /** The cloud voice for a session (needs its token), or null. */
  cloudVoice(token: () => string | null): SpeechSynthesisService;
  /** Saves results to the learner's account; null until the backend service is wired. */
  progress: TutorProgressService | null;
  /** Calls back when the OS interrupts audio (Android: background, call, focus loss). The web uses visibilitychange. */
  onInterrupted(f: (reason: string) => void): () => void;
}

let cached: TutorPlatform | null = null;
export function tutorPlatform(): TutorPlatform {
  if (cached) return cached;
  const native = isNative();
  cached = {
    native,
    api: httpTutor,
    recognition: native ? nativeRecognition : webRecognition,
    deviceVoice: native ? nativeSynthesis : webSynthesis,
    cloudVoice: (token) => cloudSynthesis(httpTutor, token),
    progress: null,
    onInterrupted: native ? onNativeInterrupted : () => () => {},
  };
  return cached;
}

/** Tests: use these services instead. */
export function setTutorPlatform(p: TutorPlatform | null) { cached = p; }
