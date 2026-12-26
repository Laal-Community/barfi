// THE CONTRACT. Platform-independent interfaces of Barfi's voice tutor. The tutor screen and session logic use only
// these; src/tutor/platform/* provides the website (Web Speech API, optional cloud voice) and Android (BarfiVoice
// native plugin: SpeechRecognizer + TextToSpeech) implementations. Same conversation logic, lesson structure,
// session rules and progress on both platforms. Change this file only through the lead (see src/tutor/README.md).
import type { Review, TurnReply, Correction, VocabItem, PronNote, Level, Mood } from "../../api/_lib/tutor/contract";

export type { Review, TurnReply, Correction, VocabItem, PronNote, Level, Mood };
export type UiLang = "fa" | "ps";

// ---------------------------------------------------------------------------------------------------------------
// Visemes (mouth shapes) and lip sync

/** Compact viseme set (close to the common 15-viseme sets). */
export type Viseme = "sil" | "PP" | "FF" | "TH" | "DD" | "kk" | "CH" | "SS" | "nn" | "RR" | "aa" | "E" | "I" | "O" | "U";
export const VISEMES: readonly Viseme[] = ["sil", "PP", "FF", "TH", "DD", "kk", "CH", "SS", "nn", "RR", "aa", "E", "I", "O", "U"];
/** A key of a viseme timeline: from time t (seconds on the playback clock) the mouth moves to viseme v. */
export interface VisemeKey { t: number; v: Viseme }
/** A word with its start time (seconds on the playback clock) and optional duration. */
export interface TimedWord { text: string; start: number; dur?: number }
/** Per-frame blend weights, 0..1 each (missing = 0). Sum is ~1 while speaking; { sil: 1 } when silent. */
export type VisemeWeights = Partial<Record<Viseme, number>>;
/** Per-frame output for the renderer: the weights, the dominant viseme and an overall jaw openness 0..1. */
export interface LipFrame { weights: VisemeWeights; viseme: Viseme; open: number }

/** Turns speech timing into per-frame mouth shapes. Timeline in, per-frame viseme weights out. */
export interface LipSyncService {
  /** A new utterance starts now: plan its visemes from estimated word lengths, read against `clock` (seconds). */
  begin(text: string, rate: number, clock: () => number): void;
  /** Replace the plan with an explicit viseme timeline (e.g. from an engine that reports visemes). */
  setTimeline(keys: VisemeKey[]): void;
  /** Replace the plan with exact word start times (e.g. the cloud voice's SSML mark time points). */
  setWords(words: TimedWord[]): void;
  /** Word-boundary callback: the engine is starting the word at this char offset now; re-anchor the plan from it. */
  word(charIndex: number, charLength?: number): void;
  end(): void;
  /** Call once per rendered frame. */
  frame(): LipFrame;
  readonly speaking: boolean;
}

// ---------------------------------------------------------------------------------------------------------------
// Speech recognition (STT)

export type MicPermission = "granted" | "denied" | "prompt" | "unknown";
export type HearError = "unsupported" | "denied" | "nothing" | "network" | "busy" | "interrupted" | "other";
export class SpeechError extends Error { constructor(public kind: HearError, msg: string = kind) { super(msg); } }

export interface RecognitionResult { text: string; confidence: number | null; alternatives: string[] }
export interface Listening {
  /** The final words heard (null when stopped/aborted before anything was heard). Rejects with SpeechError. */
  result: Promise<RecognitionResult | null>;
  /** Stop listening now and keep what was heard so far. */
  stop(): void;
  /** Stop listening now and throw away what was heard. */
  abort(): void;
}

export interface SpeechRecognitionService {
  readonly kind: "web" | "android" | "none";
  available(): Promise<boolean>;
  permission(): Promise<MicPermission>;
  /** Asks for the microphone. Called only from a learner's tap on the mic. */
  requestPermission(): Promise<boolean>;
  /** One utterance (stops by itself after the learner pauses). The microphone is on only while this runs. */
  listen(opts: { lang: string; onPartial?(text: string): void }): Listening;
}

// ---------------------------------------------------------------------------------------------------------------
// Speech synthesis (TTS) and audio playback

export type SpeakOutcome = "done" | "stopped" | "error";
/** Word-boundary / progress callbacks an engine reports while speaking. */
export interface SpeakCallbacks {
  onStart?(): void;
  /** The engine starts speaking text[charIndex, charIndex+charLength) now. */
  onWord?(charIndex: number, charLength: number): void;
  onEnd?(outcome: SpeakOutcome): void;
}
export interface SpeakOptions extends SpeakCallbacks {
  /** 0.6..1.3; 1 = normal. */
  rate: number;
  /** BCP-47, "en-US". */
  lang: string;
  /** Implementations MUST drive it: begin() at audio start, word() on each boundary (or setWords()), end() when done. */
  lipsync: LipSyncService;
}
export interface SpeechSynthesisService {
  readonly kind: "web" | "android" | "cloud" | "none";
  available(): Promise<boolean>;
  /** Resolves when the utterance ends or is stopped. */
  speak(text: string, opts: SpeakOptions): Promise<SpeakOutcome>;
  stop(): void;
}

/** Plays an audio file (the cloud voice's MP3) and exposes its true playback position for lip sync. */
export interface AudioPlaybackService {
  play(src: string): Promise<SpeakOutcome>;
  /** Seconds into the audio now (the real playback position, not wall time). */
  position(): number;
  /** Resolves when playback has actually started. */
  started(): Promise<void>;
  stop(): void;
}

// ---------------------------------------------------------------------------------------------------------------
// Conversation (server: api/tutor.ts)

export type TutorProblem = "unconfigured" | "unavailable" | "offline" | "busy" | "rate-limited" | "session-over" | "error" | "limit" | "sign-in";
export type Api<T> = { ok: true; value: T } | { ok: false; problem: TutorProblem };
export interface Turn { role: "learner" | "barfi"; text: string }

/** A Gemini Live grant from the server: a one-use ephemeral token (never the API key) for this call's voice session. */
export interface LiveGrant { token: string; model: string; url: string; startBy: number; expiresAt: number }
/** `reply` is null only when `live` is set: Barfi then opens the call over Gemini Live. */
export interface StartedSession { token: string; sessionId: string; startedAt: number; deadline: number; serverNow: number; reply: TurnReply | null; live?: LiveGrant | null }
export interface TurnInput { token: string; history: Turn[]; text: string; confidence?: number | null; alternatives?: string[]; explainIn?: UiLang | null; secondsLeft: number }

export interface TutorConversationService {
  status(): Promise<{ configured: boolean; tts: boolean; live?: boolean; serverNow: number | null; problem?: TutorProblem }>;
  /** `live: true` asks for a Gemini Live call (falls back to a normal opening line when it can't be had). */
  start(input: { level: Level; lang: UiLang; name?: string; recent?: string[]; live?: boolean }): Promise<Api<StartedSession>>;
  /** The opening line, when a Live call failed before Barfi spoke (recorded-turn fallback). */
  intro?(input: { token: string }): Promise<Api<{ reply: TurnReply; serverNow: number; deadline: number }>>;
  turn(input: TurnInput): Promise<Api<{ reply: TurnReply; serverNow: number; deadline: number }>>;
  review(input: { token: string; history: Turn[]; notes: Correction[] }): Promise<Api<{ review: Review }>>;
  /** Optional cloud voice; { ok:false, problem:"unavailable" } when the server has none. */
  tts(input: { token: string; text: string; rate: number; lang?: "en" | UiLang }): Promise<Api<{ mime: string; audio: string; words: TimedWord[] | null; visemes?: VisemeKey[] | null }>>;
  /** The cloud voice as a stream: raw PCM chunks as the server makes them (or the whole encoded line when that
   *  voice can't stream). Aborting `signal` stops the download. */
  ttsStream?(input: { token: string; text: string; rate: number; lang?: "en" | UiLang }, signal?: AbortSignal): Promise<Api<TtsStream>>;
}

/** What ttsStream gives: PCM chunks to play as they come, or one encoded line (MP3) to decode first. */
export type TtsStream =
  | { kind: "pcm"; rate: number; provider: string; chunks: AsyncIterable<Uint8Array> }
  | { kind: "encoded"; mime: string; audio: string; words: TimedWord[] | null };

// ---------------------------------------------------------------------------------------------------------------
// Sessions and results (local record + Supabase public.tutor_sessions)

export type SessionStatus = "active" | "completed" | "ended_early" | "interrupted";

/** The running session, kept in localStorage so a reload/restart resumes it (or finalises it once time is up). */
export interface ActiveSession {
  sessionId: string;
  token: string;
  /** Server ms. */
  startedAt: number;
  deadline: number;
  /** Server clock minus device clock (timer.ts). */
  offset: number;
  level: Level;
  lang: UiLang;
  history: Turn[];
  /** Corrections, words and pronunciation notes gathered turn by turn (the review still works if the last call fails). */
  notes: Correction[];
  vocab: VocabItem[];
  pronunciation: PronNote[];
  levelHint: Level | null;
}

export interface SessionResult {
  sessionId: string;
  status: Exclude<SessionStatus, "active">;
  level: Level;
  startedAt: number;
  endedAt: number;
  turns: number;
  review: Review;
  /** Only when the learner chose to keep transcripts. */
  transcript: Turn[] | null;
  /** True once saved to Supabase. */
  synced: boolean;
}

/** Repository for results: local history always, Supabase when signed in (owned by tutor-backend). */
export interface TutorProgressService {
  /** Server-stamped row for a new session; closes any stale active row of this learner. Null when offline/guest/unmigrated. */
  open(s: { sessionId: string; level: Level }): Promise<{ id: string } | null>;
  save(r: SessionResult): Promise<boolean>;
  history(limit?: number): Promise<SessionResult[]>;
}
