// Text cues the app sends into a Gemini Live call (never shown, never saved). Shared by the server's Live system
// instruction (prompts.ts) and the app (src/tutor/live), so both always agree. No imports: safe for the app bundle.
import type { UiLang } from "./contract.js";

/** The Live session's first message: Barfi then answers the phone. */
export const LIVE_CALL_CONNECTED = "[call connected]";
export const LIVE_CUES = {
  wrapUp: "[less than 40 seconds left]",
  explain: (lang: UiLang) => `[the learner tapped: explain in ${lang === "ps" ? "Pashto" : "Dari"}]`,
};
