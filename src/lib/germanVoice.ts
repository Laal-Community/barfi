// Is there a German voice on this device? Barfi reads German with the device's own text-to-speech (lib/speech): the
// Android app through the phone's engine (@capacitor-community/text-to-speech), the website through the browser's
// speechSynthesis. A voice pack is part of the system: it cannot be shipped inside the APK, and Barfi carries no
// speech engine of its own, so when German is missing the learner is asked (once, kindly) to add it.
//   * Installed: nothing is ever shown, and once seen installed it is remembered for good.
//   * Missing: a prompt on opening a German lesson. "Install" opens the phone's voice-data screen (Android), the
//     website explains where to add one. "Later" waits: at most one prompt a day, and only on a German lesson.
//   * The app checks again when it comes back to the front (resume, focus), so a voice installed meanwhile closes it.
import { isNative } from "./platform";
import { forgetVoices, listVoices } from "./speech";

export const GERMAN = "de-DE";
const KEY = "barfi-de-voice";

export interface VoicePromptState {
  /** A German voice was found once: never ask again. */
  installed?: boolean;
  /** The day "Later" was last pressed (YYYY-MM-DD): no prompt again that day. */
  later?: string;
}

const isGermanVoice = (lang: string | undefined) => /^de([-_]|$)/i.test(lang ?? "");

/**
 * Whether this device has a German voice. Android: the engine supports de-DE and lists a German voice. Web: the
 * browser lists a German voice (null when the browser cannot speak at all, so there is nothing to install).
 */
export async function hasGermanVoice(): Promise<boolean | null> {
  try {
    if (isNative()) {
      const { TextToSpeech } = await import("@capacitor-community/text-to-speech");
      forgetVoices(); // a pack installed since the last look must show up
      const [{ supported }, { voices }] = await Promise.all([
        TextToSpeech.isLanguageSupported({ lang: GERMAN }).catch(() => ({ supported: false })),
        TextToSpeech.getSupportedVoices().catch(() => ({ voices: [] as { lang: string }[] })),
      ]);
      return !!supported && (voices ?? []).some((v) => isGermanVoice(v.lang));
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    return (await listVoices(GERMAN)).length > 0;
  } catch { return null; }
}

/** Opens the phone's own screen for downloading voice data (Android only). */
export async function openVoiceInstall(): Promise<void> {
  if (!isNative()) return;
  const { TextToSpeech } = await import("@capacitor-community/text-to-speech");
  await TextToSpeech.openInstall().catch(() => {});
}

export function readVoiceState(): VoicePromptState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" ? { installed: v.installed === true, later: typeof v.later === "string" ? v.later : undefined } : {};
  } catch { return {}; }
}
export function writeVoiceState(s: VoicePromptState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: ask again next time */ }
}
/** A German voice was found: never show the prompt again. */
export const markVoiceInstalled = () => writeVoiceState({ ...readVoiceState(), installed: true });
/** "Later": no prompt again today. */
export const markVoiceLater = (day: string) => writeVoiceState({ ...readVoiceState(), later: day });

/** Whether to show the prompt now: the voice is missing (false, not unknown), it was never installed, and "Later" was not pressed today. */
export function shouldPromptVoice(found: boolean | null, state: VoicePromptState, day: string): boolean {
  if (found !== false || state.installed) return false;
  return state.later !== day;
}
