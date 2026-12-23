// Is there a voice for the course's language on this device? Barfi reads German and Turkish with the device's own
// text-to-speech (lib/speech): the Android app through the phone's engine (@capacitor-community/text-to-speech), the
// website through the browser's speechSynthesis. A voice pack is part of the system: it cannot be shipped inside the
// APK, and Barfi carries no speech engine of its own, so when the language is missing the learner is asked (once,
// kindly) to add it. English voices come with every phone, so English never asks.
//   * Installed: nothing is ever shown, and once seen installed it is remembered for good (per language).
//   * Missing: a prompt on opening a lesson of that course. "Install" opens the phone's voice-data screen (Android),
//     the website explains where to add one. "Later" waits: at most one prompt a day, and only on such a lesson.
//   * The app checks again when it comes back to the front (resume, focus), so a voice installed meanwhile closes it.
import { isNative } from "./platform";
import { forgetVoices, listVoices } from "./speech";

/** The courses that ask for their voice, by the speech language they read in. */
export const VOICE_PROMPT_LANGS: Readonly<Record<string, string>> = { de: "de-DE", tr: "tr-TR" };
/** Whether a course asks for its voice when the device lacks it (German and Turkish; never English or programming). */
export const asksForVoice = (course: string | null | undefined) => !!course && course in VOICE_PROMPT_LANGS;

export interface VoicePromptState {
  /** A voice in this language was found once: never ask again. */
  installed?: boolean;
  /** The day "Later" was last pressed (YYYY-MM-DD): no prompt again that day. */
  later?: string;
}

const code = (lang: string) => lang.replace("_", "-").toLowerCase().slice(0, 2);
/** A voice («de-DE», «de_AT», «tr-TR») in the language `lang` («de-DE», «tr-TR»). */
export const isVoiceOf = (voiceLang: string | undefined, lang: string) => new RegExp(`^${code(lang)}([-_]|$)`, "i").test(voiceLang ?? "");

/**
 * Whether this device has a voice for `lang`. Android: the engine supports it and lists a voice in it. Web: the
 * browser lists a voice in it (null when the browser cannot speak at all, so there is nothing to install).
 */
export async function hasVoice(lang: string): Promise<boolean | null> {
  try {
    if (isNative()) {
      const { TextToSpeech } = await import("@capacitor-community/text-to-speech");
      forgetVoices(); // a pack installed since the last look must show up
      const [{ supported }, { voices }] = await Promise.all([
        TextToSpeech.isLanguageSupported({ lang }).catch(() => ({ supported: false })),
        TextToSpeech.getSupportedVoices().catch(() => ({ voices: [] as { lang: string }[] })),
      ]);
      return !!supported && (voices ?? []).some((v) => isVoiceOf(v.lang, lang));
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    return (await listVoices(lang)).length > 0;
  } catch { return null; }
}

/** Opens the phone's own screen for downloading voice data (Android only). */
export async function openVoiceInstall(): Promise<void> {
  if (!isNative()) return;
  const { TextToSpeech } = await import("@capacitor-community/text-to-speech");
  await TextToSpeech.openInstall().catch(() => {});
}

/** Where a course's prompt state is kept on this device («barfi-de-voice», «barfi-tr-voice»). */
const keyOf = (course: string) => `barfi-${course}-voice`;
export function readVoiceState(course = "de"): VoicePromptState {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(course)) ?? "{}");
    return v && typeof v === "object" ? { installed: v.installed === true, later: typeof v.later === "string" ? v.later : undefined } : {};
  } catch { return {}; }
}
export function writeVoiceState(s: VoicePromptState, course = "de") {
  try { localStorage.setItem(keyOf(course), JSON.stringify(s)); } catch { /* private mode: ask again next time */ }
}
/** The voice was found: never show this course's prompt again. */
export const markVoiceInstalled = (course = "de") => writeVoiceState({ ...readVoiceState(course), installed: true }, course);
/** "Later": no prompt again today for this course. */
export const markVoiceLater = (day: string, course = "de") => writeVoiceState({ ...readVoiceState(course), later: day }, course);

/** Whether to show the prompt now: the voice is missing (false, not unknown), it was never installed, and "Later" was not pressed today. */
export function shouldPromptVoice(found: boolean | null, state: VoicePromptState, day: string): boolean {
  if (found !== false || state.installed) return false;
  return state.later !== day;
}
