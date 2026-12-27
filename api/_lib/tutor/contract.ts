// Shared data shapes of the voice tutor (server and app). Owned by the lead; change only through a PR to
// feat/voice-tutor that updates docs/tutor-architecture.md too. Pure types and constants, no imports.

/** A tutor session lasts exactly five minutes, counted by the server from the moment it starts. */
export const SESSION_MS = 5 * 60_000;

export type Level = "beginner" | "intermediate" | "advanced";
export type UiLang = "fa" | "ps";
export const LEVELS: readonly Level[] = ["beginner", "intermediate", "advanced"];
export type Mood = "happy" | "encourage" | "confused" | "thinking" | "neutral";
export const MOODS: readonly Mood[] = ["happy", "encourage", "confused", "thinking", "neutral"];

export interface Turn { role: "learner" | "barfi"; text: string }
export interface Correction {
  said: string; better: string; why: string; kind: "grammar" | "vocabulary" | "pronunciation" | "structure";
  /** major = a real, meaning-changing mistake that Barfi corrects out loud; minor = a small slip (shown only). */
  severity?: "minor" | "major";
}
export interface VocabItem { word: string; meaning: string; example?: string }
export interface PronNote { word: string; tip: string }

/** What one tutor turn answers. `say` is spoken aloud in English; `explain` is shown (Dari or Pashto) when asked. */
export interface TurnReply {
  say: string;
  explain: string | null;
  /** The same explanation for the voice only: short vowels (zabar/zer/pesh) on ambiguous words. Never shown. */
  explainTts?: string | null;
  correction: Correction | null;
  /** Barfi asked the learner to say it again (after a big mistake was corrected out loud). */
  retry?: boolean;
  vocab: VocabItem[];
  pronunciation: PronNote[];
  mood: Mood;
  /** The model's read of the learner's level from this turn (the app suggests it for the next session). */
  levelHint: Level | null;
}

export interface Review {
  summary: string;
  wentWell: string[];
  corrections: Correction[];
  vocab: VocabItem[];
  pronunciation: PronNote[];
  nextPractice: string;
  /** 0–100, a simple performance score (fluency, accuracy, effort). */
  score: number;
  suggestedLevel: Level;
}

