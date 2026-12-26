// Platform compatibility layer: picks the tutor's services for where it runs. The screen calls tutorPlatform() and
// never checks the platform itself.
//   Website:     Web Speech recognition (else typed input) + browser speechSynthesis, or the server's cloud voice
//                when configured (src/tutor/speech/select.ts, Agent 3).
//   Android app: BarfiVoice native plugin (SpeechRecognizer + TextToSpeech, src/tutor/platform/android.ts, Agent 6);
//                the WebView's Web Speech is never used there.
import { httpTutor } from "../conversation";
import { tutorProgress } from "../progress";
import { selectSpeech, type SpeechStack } from "../speech/select";
import { unlockWebSpeech } from "../speech/synthesis";
import { onNativeInterrupted, useNativeSpeech } from "./android";
import type { TutorConversationService, TutorProgressService } from "../types";

export interface TutorPlatform {
  native: boolean;
  api: TutorConversationService;
  /** Builds the speech stack (recognition or typed input, cloud→device voice, playback, mute). */
  speech(o: { cloudAvailable: boolean; preferCloud: boolean; token: () => string | null }): Promise<SpeechStack>;
  /** Call inside the tap that starts a session (iOS/Safari audio and speech unlock). */
  unlockAudio(stack: SpeechStack | null): void;
  /** Saves results to the learner's account; null until the backend service is wired. */
  progress: TutorProgressService | null;
  /** Calls back when the OS interrupts audio (Android: background, call, focus loss). The web uses visibilitychange. */
  onInterrupted(f: (reason: string) => void): () => void;
}

let cached: TutorPlatform | null = null;
export function tutorPlatform(): TutorPlatform {
  if (cached) return cached;
  const native = useNativeSpeech();
  cached = {
    native,
    api: httpTutor,
    speech: (o) => selectSpeech({ native, api: httpTutor, ...o }),
    unlockAudio: (stack) => { stack?.playback.unlock(); if (!native) unlockWebSpeech(); },
    progress: tutorProgress,
    onInterrupted: native ? onNativeInterrupted : () => () => {},
  };
  return cached;
}

/** Tests: use these services instead. */
export function setTutorPlatform(p: TutorPlatform | null) { cached = p; }
