// The language a course teaches (English, German) is read aloud with the device's own speech voice (works offline on most phones),
// and, where the browser has it, heard back with speech recognition for speaking practice.
// The Android app's WebView has no speechSynthesis, so there the phone's text-to-speech engine reads instead.
import { isNative } from "./platform";

/** One reading voice the device offers (in the language of the current course). */
export interface Voice { id: string; name: string; lang: string; local: boolean }

/** The speech language of each course that is read aloud (the same as `speech` in its course.json). */
export const SPEECH_LANGS: Record<string, string> = { en: "en-US", de: "de-DE", tr: "tr-TR" };
/** The speech language for a course: English for every course that is not a language course (code is never read). */
export const speechLangFor = (course: string | undefined | null) => SPEECH_LANGS[course ?? ""] ?? "en-US";
let current = "en-US";
/** Read aloud and listen in this language from now on (the store sets it to the current course's language). */
export function setSpeechLang(lang: string | undefined) { current = lang || "en-US"; }
/** The language the device voice reads in now, such as "en-US" or "de-DE". */
export const speechLang = () => current;
const prefix = (lang: string) => lang.replace("_", "-").toLowerCase().slice(0, 2);
const sameLang = (a: string, b: string) => prefix(a) === prefix(b);

let preferred = "";
/** The voice chosen in settings (its id), or "" for the device's default voice. */
export function setPreferredVoice(id: string) { preferred = id || ""; }

let nativeVoices: { voiceURI: string; name: string; lang: string; localService?: boolean }[] | null = null;
/** Read the phone's voices again next time (a voice pack may have been installed meanwhile). */
export function forgetVoices() { nativeVoices = null; }
async function loadNativeVoices() {
  if (nativeVoices) return nativeVoices;
  const { TextToSpeech } = await import("@capacitor-community/text-to-speech");
  nativeVoices = (await TextToSpeech.getSupportedVoices()).voices ?? [];
  return nativeVoices;
}

/** The voices this phone or browser offers for `lang` (the current course's language by default; an empty list when it
 * offers none). */
export async function listVoices(lang = current): Promise<Voice[]> {
  try {
    if (isNative()) {
      return (await loadNativeVoices()).filter((v) => sameLang(v.lang, lang))
        .map((v) => ({ id: v.voiceURI, name: v.name, lang: v.lang.replace("_", "-"), local: v.localService !== false }));
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
    const read = () => speechSynthesis.getVoices();
    let all = read();
    if (!all.length) {
      // Chrome fills the list a moment later and says so with voiceschanged.
      all = await new Promise<SpeechSynthesisVoice[]>((resolve) => {
        const done = () => { speechSynthesis.removeEventListener("voiceschanged", done); resolve(read()); };
        speechSynthesis.addEventListener("voiceschanged", done);
        setTimeout(done, 1500);
      });
    }
    return all.filter((v) => sameLang(v.lang, lang)).map((v) => ({ id: v.voiceURI, name: v.name, lang: v.lang.replace("_", "-"), local: v.localService }));
  } catch { return []; }
}

function sayNative(text: string, lang: string, rate: number) {
  const root = typeof document !== "undefined" ? document.documentElement : null;
  void import("@capacitor-community/text-to-speech").then(async ({ TextToSpeech }) => {
    await TextToSpeech.stop().catch(() => {});
    root?.classList.add("tts-speaking");
    let voice: number | undefined;
    if (preferred) {
      // The chosen voice reads only its own language (an English voice never reads German).
      const i = (await loadNativeVoices().catch(() => [])).findIndex((v) => v.voiceURI === preferred && sameLang(v.lang, lang));
      if (i >= 0) voice = i;
    }
    try { await TextToSpeech.speak({ text, lang, rate: Math.min(1, rate + 0.1), category: "ambient", ...(voice !== undefined ? { voice } : {}) }); }
    finally { root?.classList.remove("tts-speaking"); }
  }).catch(() => root?.classList.remove("tts-speaking"));
}

export function say(text: string, lang = current, rate = 0.85) {
  if (!text) return;
  if (isNative()) return sayNative(text, lang, rate);
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang; u.rate = rate;
  const voices = speechSynthesis.getVoices();
  const chosen = preferred ? voices.find((v) => v.voiceURI === preferred && sameLang(v.lang, lang)) : undefined;
  const voice = chosen ?? voices.find((v) => v.lang.replace("_", "-").toLowerCase() === lang.toLowerCase()) ?? voices.find((v) => sameLang(v.lang, lang));
  if (voice) u.voice = voice;
  // While the voice speaks, the character beside the prompt talks (see .tts-speaking in game.css).
  const root = typeof document !== "undefined" ? document.documentElement : null;
  u.onstart = () => root?.classList.add("tts-speaking");
  u.onend = u.onerror = () => root?.classList.remove("tts-speaking");
  speechSynthesis.speak(u);
}

export const canSpeak = () => isNative() || (typeof window !== "undefined" && "speechSynthesis" in window);

interface Recognition {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; abort(): void;
}
type RecognitionCtor = new () => Recognition;
const Ctor = (): RecognitionCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
/** Speech recognition needs the browser's support (Chrome, Edge, Safari) and, in most browsers, a connection. */
export const canRecognize = () => !!Ctor() && (typeof navigator === "undefined" || navigator.onLine !== false);

export type HearProblem = "unsupported" | "denied" | "nothing" | "other";
/** Listen once and return every alternative heard (best first). `stop()` aborts. */
export function hear(lang = current): { result: Promise<string[]>; stop(): void } {
  const C = Ctor();
  if (!C) return { result: Promise.reject(new Error("unsupported")), stop() {} };
  const r = new C();
  r.lang = lang; r.interimResults = false; r.maxAlternatives = 4; r.continuous = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const result = new Promise<string[]>((resolve, reject) => {
    let got: string[] = [];
    r.onresult = (e) => { const first = e.results[0]; got = Array.from({ length: first.length }, (_, i) => first[i].transcript); };
    r.onerror = (e) => reject(new Error(e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : e.error === "no-speech" ? "nothing" : "other"));
    r.onend = () => { clearTimeout(timer); if (got.length) resolve(got); else reject(new Error("nothing")); };
    try { r.start(); } catch { reject(new Error("other")); }
    timer = setTimeout(() => r.abort(), 9000);
  });
  return { result, stop: () => { clearTimeout(timer); try { r.abort(); } catch { /* already stopped */ } } };
}
