// The German voice check (lib/courseVoice, which does the same for every course that asks for its voice: German and
// Turkish). Kept under its own name for the German course's code and tests.
import { hasVoice } from "./courseVoice";
export { markVoiceInstalled, markVoiceLater, openVoiceInstall, readVoiceState, shouldPromptVoice, writeVoiceState, type VoicePromptState } from "./courseVoice";

export const GERMAN = "de-DE";
export const TURKISH = "tr-TR";
/** Whether this device has a German voice (see lib/courseVoice hasVoice). */
export const hasGermanVoice = () => hasVoice(GERMAN);
/** Whether this device has a Turkish voice. */
export const hasTurkishVoice = () => hasVoice(TURKISH);
