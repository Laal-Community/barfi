// Website implementations: the browser's own speech recognition (Chrome, Edge, Safari; Firefox has none, so the
// tutor offers typing there) and speech synthesis with word-boundary events for lip sync. Every feature is detected,
// never assumed. In Chrome, recognition is done by Google's servers (the browser sends the audio; Barfi does not).
import { SpeechError, type HearError, type Listening, type MicPermission, type SpeechRecognitionService, type SpeechSynthesisService, type SpeakOutcome } from "../types";
import { estimatedWords } from "../lipsyncVisemes";

interface RecAlt { transcript: string; confidence: number }
interface RecResult { isFinal: boolean; length: number; [i: number]: RecAlt }
interface Recognition {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<RecResult> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type RecognitionCtor = new () => Recognition;
const Ctor = (): RecognitionCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export function mapRecognitionError(code: string): HearError {
  switch (code) {
    case "not-allowed": case "service-not-allowed": return "denied";
    case "no-speech": return "nothing";
    case "network": return "network";
    case "aborted": return "interrupted";
    case "audio-capture": return "other";
    case "language-not-supported": return "unsupported";
    default: return "other";
  }
}

export const webRecognition: SpeechRecognitionService = {
  kind: "web",
  available: async () => !!Ctor(),
  async permission(): Promise<MicPermission> {
    try {
      const p = await navigator.permissions?.query({ name: "microphone" as PermissionName });
      return (p?.state as MicPermission | undefined) ?? "unknown";
    } catch { return "unknown"; }
  },
  async requestPermission() {
    // Asked only when the learner taps the mic. The stream is closed straight away: recognition opens its own, and
    // the browser's "microphone in use" indicator must not stay on.
    try {
      const s = await navigator.mediaDevices?.getUserMedia({ audio: true });
      s?.getTracks().forEach((t) => t.stop());
      return !!s;
    } catch { return false; }
  },
  listen({ lang, onPartial }): Listening {
    const C = Ctor();
    if (!C) return { result: Promise.reject(new SpeechError("unsupported")), stop() {}, abort() {} };
    const r = new C();
    r.lang = lang; r.interimResults = true; r.maxAlternatives = 4; r.continuous = false;
    let aborted = false;
    const result = new Promise<{ text: string; confidence: number | null; alternatives: string[] } | null>((resolve, reject) => {
      let finalText = "", partial = "", confidence: number | null = null, alternatives: string[] = [], err: HearError | null = null;
      r.onresult = (e) => {
        partial = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) {
            finalText += res[0].transcript;
            confidence = typeof res[0].confidence === "number" && res[0].confidence > 0 ? res[0].confidence : null;
            alternatives = Array.from({ length: res.length }, (_, k) => res[k].transcript).slice(1);
          } else partial += res[0].transcript;
        }
        onPartial?.((finalText + partial).trim());
      };
      r.onerror = (e) => { err = mapRecognitionError(e.error); };
      r.onend = () => {
        const text = (finalText || partial).trim();
        if (aborted) return resolve(null);
        if (text) return resolve({ text, confidence, alternatives });
        if (err && err !== "nothing" && err !== "interrupted") return reject(new SpeechError(err));
        resolve(null);
      };
    });
    try { r.start(); } catch { return { result: Promise.reject(new SpeechError("busy")), stop() {}, abort() {} }; }
    return { result, stop: () => { try { r.stop(); } catch { /* ended */ } }, abort: () => { aborted = true; try { r.abort(); } catch { /* ended */ } } };
  },
};

/** Clear, natural English voices first (these exist in common browsers); then any en-US, then any English voice. */
const PREFERRED = [/Google US English/i, /Microsoft (Aria|Jenny|Ava|Emma).*Natural/i, /Natural/i, /Neural/i, /Samantha/i, /Google UK English Female/i, /Karen|Moira|Tessa/i];
export function pickEnglishVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const en = voices.filter((v) => /^en[-_]/i.test(v.lang));
  for (const re of PREFERRED) { const v = en.find((x) => re.test(x.name)); if (v) return v; }
  return en.find((v) => /en[-_]US/i.test(v.lang)) ?? en[0] ?? null;
}

let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null;
function voices(): Promise<SpeechSynthesisVoice[]> {
  voicesReady ??= new Promise((resolve) => {
    const read = () => speechSynthesis.getVoices();
    if (read().length) return resolve(read());
    const done = () => { speechSynthesis.removeEventListener("voiceschanged", done); resolve(read()); };
    speechSynthesis.addEventListener("voiceschanged", done);
    setTimeout(done, 1500);
  });
  return voicesReady;
}

let current: SpeechSynthesisUtterance | null = null;
export const webSynthesis: SpeechSynthesisService = {
  kind: "web",
  available: async () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance === "function",
  async speak(text, { rate, lang, lipsync }): Promise<SpeakOutcome> {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    current = u;
    u.lang = lang; u.rate = rate; u.pitch = 1.05;
    const v = pickEnglishVoice(await voices());
    if (v) u.voice = v;
    let t0 = 0;
    const clock = () => (t0 ? (performance.now() - t0) / 1000 : 0);
    return new Promise<SpeakOutcome>((resolve) => {
      let settled = false;
      const finish = (o: SpeakOutcome) => { if (settled) return; settled = true; clearTimeout(guard); lipsync.end(); if (current === u) current = null; resolve(o); };
      // Some engines never fire onend (Chrome with network voices now and then): a generous guard ends the line.
      const est = estimatedWords(text, rate).reduce((s, w) => s + (w.dur ?? 0), 0);
      const guard = setTimeout(() => { speechSynthesis.cancel(); finish("done"); }, (est * 2 + 4) * 1000);
      u.onstart = () => { t0 = performance.now(); lipsync.begin(text, rate, clock); };
      u.onboundary = (e) => { if (e.name === "word" || e.name === undefined) lipsync.word(e.charIndex, e.charLength); };
      u.onend = () => finish(current === u ? "done" : "stopped");
      u.onerror = (e) => finish(e.error === "interrupted" || e.error === "canceled" ? "stopped" : "error");
      speechSynthesis.speak(u);
    });
  },
  stop() { current = null; try { speechSynthesis.cancel(); } catch { /* none */ } },
};
