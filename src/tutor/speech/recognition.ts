// Website speech-to-text over the browser's Web Speech API (SpeechRecognition / webkitSpeechRecognition).
//
//  * interim results: onPartial gets the words as they are heard (for the live transcript);
//  * our own end-pointing: learners pause mid-sentence, so on desktop we listen in continuous mode and decide the
//    turn is over after `silenceMs` without new words (not the engine's short default pause);
//  * auto-restart: engines end a session by themselves (Chrome after a network hiccup or a long pause, Safari after
//    a short while); while the learner has not finished we restart quietly and keep what was already heard;
//  * no-speech / max-length timeouts, and one automatic retry on a network error;
//  * errors map onto the contract's HearError kinds; the UI offers "try again" or typing.
// Android Chrome repeats results in continuous mode and beeps on every start, so there we use single-shot mode and
// the engine's own end-pointing. In Chrome the audio goes to Google's speech service (disclosed in the UI); Barfi's
// server never receives audio.
import { SpeechError, type HearError, type Listening, type MicPermission, type RecognitionResult, type SpeechRecognitionService } from "../types";
import { detectCapabilities, recognitionCtor } from "./env";
import { queryMicPermission, requestMicrophone } from "./permission";

// Minimal structural types of the Web Speech API (lib.dom has no SpeechRecognition).
export interface RecAlt { transcript: string; confidence: number }
export interface RecResult { isFinal: boolean; length: number; [i: number]: RecAlt }
export interface RecEvent { resultIndex: number; results: ArrayLike<RecResult> }
export interface Recognition {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  onstart?: (() => void) | null;
  onspeechstart?: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}

export function mapRecognitionError(code: string): HearError {
  switch (code) {
    case "not-allowed": case "service-not-allowed": return "denied";
    case "no-speech": return "nothing";
    case "network": return "network";
    case "aborted": return "interrupted";
    case "audio-capture": return "other"; // no microphone / it failed
    case "language-not-supported": case "bad-grammar": return "unsupported";
    default: return "other";
  }
}

export type ListenState = "starting" | "listening" | "hearing" | "restarting" | "ended";

export interface WebListenOptions {
  lang: string;
  onPartial?(text: string): void;
  /** Listening phase changes, for the mic indicator. */
  onState?(s: ListenState): void;
  /** Quiet time after the last heard word that ends the turn. Default 1500 ms (learners pause to think). */
  silenceMs?: number;
  /** Give up when nothing at all is heard for this long. Default 8000 ms. */
  noSpeechMs?: number;
  /** Hard cap on one turn. Default 30000 ms. */
  maxMs?: number;
  /** Quiet restarts allowed after the engine ends early or a network error. Default 3. */
  maxRestarts?: number;
  /** Continuous mode with our own end-pointing. Default: on, except on Android (see above). */
  continuous?: boolean;
}

export const LISTEN_DEFAULTS = { silenceMs: 1500, noSpeechMs: 8000, maxMs: 30_000, maxRestarts: 3 } as const;
const STOP_GRACE_MS = 1500;

interface Segment { text: string; confidence: number | null; alternatives: string[] }
const join = (parts: string[]) => parts.map((p) => p.trim()).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();

let active: { abort(): void } | null = null;

/** One spoken turn. Resolves with the words (null when nothing was heard / aborted); rejects with SpeechError. */
export function listenWeb(opts: WebListenOptions): Listening {
  const Ctor = recognitionCtor() as (new () => Recognition) | null;
  if (!Ctor) return { result: Promise.reject(new SpeechError("unsupported")), stop() {}, abort() {} };
  active?.abort(); // one microphone session at a time
  const caps = detectCapabilities();
  const silenceMs = opts.silenceMs ?? LISTEN_DEFAULTS.silenceMs;
  const noSpeechMs = opts.noSpeechMs ?? LISTEN_DEFAULTS.noSpeechMs;
  const maxMs = opts.maxMs ?? LISTEN_DEFAULTS.maxMs;
  const maxRestarts = opts.maxRestarts ?? LISTEN_DEFAULTS.maxRestarts;
  const continuous = opts.continuous ?? !caps.isAndroid;

  const committed: Segment[] = [];   // finals of earlier engine sessions (and the partial they ended on)
  let runFinals: Segment[] = [];     // finals of the current engine session
  let runPartial = "";
  let lastHeard = 0;                 // time of the last new words
  let restarts = 0;
  let rec: Recognition | null = null;
  let fatal: HearError | null = null;
  let lastErr: HearError | null = null;
  let finishing = false;             // we asked the engine to stop: finish at its onend
  let aborted = false;
  let settled = false;
  const t0 = Date.now();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (f: () => void, ms: number) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); return t; };
  let silenceT: ReturnType<typeof setTimeout> | null = null;

  let resolveP!: (r: RecognitionResult | null) => void;
  let rejectP!: (e: SpeechError) => void;
  const result = new Promise<RecognitionResult | null>((res, rej) => { resolveP = res; rejectP = rej; });

  const text = () => join([...committed.map((s) => s.text), ...runFinals.map((s) => s.text), runPartial]);
  const settle = (r: RecognitionResult | null, err?: SpeechError) => {
    if (settled) return;
    settled = true;
    timers.forEach(clearTimeout); timers.clear();
    if (rec) { rec.onresult = rec.onerror = rec.onend = null; }
    if (active === handle) active = null;
    opts.onState?.("ended");
    if (err) rejectP(err); else resolveP(r);
  };
  const outcome = (): RecognitionResult | null => {
    const segs = [...committed, ...runFinals];
    const t = text();
    if (!t) return null;
    const confs = segs.map((s) => s.confidence).filter((c): c is number => c !== null);
    const confidence = confs.length && segs.length && !runPartial ? confs.reduce((a, b) => a + b, 0) / confs.length : null;
    // Alternatives are whole-utterance guesses: the earlier words plus each alternative of the last segment.
    const last = segs[segs.length - 1];
    const head = join(segs.slice(0, -1).map((s) => s.text));
    const alternatives = last && !runPartial ? last.alternatives.map((a) => join([head, a])).filter((a) => a && a !== t).slice(0, 3) : [];
    return { text: t, confidence, alternatives };
  };
  const endTurn = () => { // we decide the turn is over: ask the engine to stop and deliver its last words
    if (finishing || settled) return;
    finishing = true;
    try { rec?.stop(); } catch { /* already ended */ }
    later(() => settle(outcome()), STOP_GRACE_MS); // some engines never fire onend after stop()
  };
  const armSilence = () => {
    if (silenceT) { clearTimeout(silenceT); timers.delete(silenceT); }
    silenceT = later(endTurn, silenceMs);
  };

  const startRun = (): boolean => {
    const r = new Ctor();
    rec = r;
    r.lang = opts.lang; r.interimResults = true; r.maxAlternatives = 4; r.continuous = continuous;
    runFinals = []; runPartial = "";
    r.onresult = (e) => {
      if (rec !== r) return;
      // Rebuild this session's view from all its results (indexes restart with every engine session).
      const finals: Segment[] = []; let partial = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res || !res[0]) continue;
        if (res.isFinal) {
          const c = res[0].confidence;
          finals.push({ text: res[0].transcript, confidence: typeof c === "number" && c > 0 ? c : null, alternatives: Array.from({ length: res.length }, (_, k) => res[k]?.transcript ?? "").slice(1) });
        } else partial += res[0].transcript;
      }
      const before = text();
      runFinals = finals; runPartial = partial;
      const now = text();
      if (now !== before) {
        lastHeard = Date.now();
        opts.onState?.("hearing");
        opts.onPartial?.(now);
        if (continuous) armSilence();
      }
    };
    r.onerror = (e) => {
      if (rec !== r) return;
      const kind = mapRecognitionError(e.error);
      lastErr = kind;
      if (kind === "denied" || kind === "unsupported" || (kind === "other" && e.error === "audio-capture")) fatal = kind;
    };
    r.onend = () => {
      if (rec !== r || settled) return;
      if (aborted) return settle(null);
      if (fatal) return settle(null, new SpeechError(fatal));
      if (finishing) return settle(outcome());
      // The engine ended by itself.
      const heard = !!text();
      const elapsed = Date.now() - t0;
      const quietFor = heard ? Date.now() - lastHeard : elapsed;
      const canRestart = restarts < maxRestarts && elapsed < maxMs;
      const wantMore = heard ? continuous && quietFor < silenceMs : elapsed < noSpeechMs;
      if (canRestart && (wantMore || (lastErr === "network" && restarts === 0))) {
        restarts++;
        // keep what this session heard, including an unfinished partial
        committed.push(...runFinals);
        if (runPartial.trim()) committed.push({ text: runPartial, confidence: null, alternatives: [] });
        runFinals = []; runPartial = ""; lastErr = null;
        opts.onState?.("restarting");
        if (!startRun()) settle(outcome());
        return;
      }
      if (heard) return settle(outcome());
      if (lastErr && lastErr !== "nothing" && lastErr !== "interrupted") return settle(null, new SpeechError(lastErr));
      settle(null);
    };
    try { r.start(); opts.onState?.(restarts ? "listening" : "starting"); return true; }
    catch { return false; }
  };

  const handle = {
    abort: () => { if (settled) return; aborted = true; try { rec?.abort(); } catch { /* ended */ } later(() => settle(null), STOP_GRACE_MS); },
  };
  if (!startRun()) {
    settle(null, new SpeechError("busy"));
    return { result, stop() {}, abort() {} };
  }
  active = handle;
  opts.onState?.("listening");
  later(() => { if (!text()) endTurn(); }, noSpeechMs);
  later(endTurn, maxMs);
  return { result, stop: endTurn, abort: handle.abort };
}

/** The website's SpeechRecognitionService (contract). Extra tuning goes through listenWeb directly. */
export function createWebRecognition(defaults: Omit<WebListenOptions, "lang" | "onPartial"> = {}): SpeechRecognitionService {
  return {
    kind: "web",
    available: async () => { const c = detectCapabilities(); return c.recognition && c.secureContext && !c.isAndroidWebView; },
    permission: (): Promise<MicPermission> => queryMicPermission(),
    requestPermission: async () => (await requestMicrophone()).ok,
    listen: ({ lang, onPartial }) => listenWeb({ ...defaults, lang, onPartial }),
  };
}

export const webRecognition: SpeechRecognitionService = createWebRecognition();
