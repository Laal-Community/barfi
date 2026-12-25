// How Barfi adapts to the learner's level: sentence length, vocabulary, tenses, how much it corrects and how fast the
// voice should speak. Pure data + a small heuristic that reads a level from what the learner actually says (used when
// the model gives no levelHint, and to sanity-check the one it gives).
import { LEVELS, type Level } from "./contract.js";

export interface LevelProfile {
  level: Level;
  cefr: string;
  /** Prompt text describing how Barfi speaks at this level. */
  style: string;
  /** Hard cap on words in a spoken reply (enforced after the model answers). */
  maxSayWords: number;
  /** Suggested speaking rate for the voice (1 = normal). */
  rate: number;
  /** What to correct at this level (and what to let go). */
  correct: string;
  /** Good opening questions (the prompt offers a few, picked per session so openings vary). */
  openers: readonly string[];
}

export const LEVEL_PROFILES: Record<Level, LevelProfile> = {
  beginner: {
    level: "beginner", cefr: "A1–A2", maxSayWords: 24, rate: 0.85,
    style: "Very short, clear spoken sentences (5–9 words) with the most common 1000 words, said slowly and warmly. Present simple mostly, some past simple. Ask easy questions they can answer in a few words. If the learner seems lost, give them a short example answer they can copy.",
    correct: "Correct only mistakes that block meaning or are very common (verb 'to be', plural -s, past of common verbs, word order). Let small slips go.",
    openers: ["What is your name?", "Where are you from?", "What do you like to eat?", "How are you today?", "Do you have brothers or sisters?", "What is your favourite colour?"],
  },
  intermediate: {
    level: "intermediate", cefr: "B1–B2", maxSayWords: 32, rate: 0.95,
    style: "Relaxed everyday spoken English (sentences up to about 12 words), past, present perfect and future, common phrasal verbs, the way friends talk. Ask open, curious questions (why, how, what happened, what was it like).",
    correct: "Correct tense errors, articles, prepositions, word choice and unnatural phrasing, one at a time. Offer a more natural way to say it.",
    openers: ["What did you do last weekend?", "Tell me about your city.", "What are you learning these days?", "What is a typical day like for you?", "What would you like to do in the future?"],
  },
  advanced: {
    level: "advanced", cefr: "C1", maxSayWords: 40, rate: 1.0,
    style: "Fluent, natural conversational English with idioms and varied structures, like two friends having a real discussion. Share a quick view of your own now and then, ask for their opinions, reasons and stories, and gently push for nuance.",
    correct: "Correct subtle errors: collocations, register, idiomatic usage, complex structures. Suggest a more precise or elegant word when it helps.",
    openers: ["What is something you changed your mind about recently?", "If you could improve one thing in your city, what would it be?", "What makes a good teacher, in your opinion?", "Which book or film affected you most, and why?"],
  },
};

export const profile = (l: Level): LevelProfile => LEVEL_PROFILES[l] ?? LEVEL_PROFILES.beginner;

/** Everyday topics Barfi rotates through so sessions don't all sound the same. */
export const TOPICS = [
  "family and friends", "food and cooking", "school and studying", "work and jobs", "the bazaar and shopping",
  "weather and seasons", "hobbies and sport", "travel inside Afghanistan (Kabul, Herat, Bamyan, Mazar)", "dreams and plans",
  "daily routine", "technology and phones", "festivals and Nowruz", "animals and nature", "health and staying active",
  "books, stories and films", "helping others",
] as const;

/** A stable pseudo-random pick from a seed (the session id), so a session keeps its topic plan across turns. */
export function seeded<T>(items: readonly T[], seed: string, n: number): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const pool = [...items], out: T[] = [];
  while (out.length < n && pool.length) {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
    out.push(pool.splice(h % pool.length, 1)[0]);
  }
  return out;
}

const ADVANCED_MARKERS = /\b(although|whereas|nevertheless|however|despite|would have|had been|if i were|in my opinion|on the other hand|consequently|furthermore)\b/i;
const INTERMEDIATE_MARKERS = /\b(because|when|while|have been|has been|will|going to|used to|since|until|which|who)\b/i;

/**
 * A rough level read from the learner's own lines (English words only). Needs at least ~12 words to say anything;
 * returns null otherwise. Only a hint: the model's own levelHint is preferred when it gives one.
 */
export function estimateLevel(learnerLines: string[]): Level | null {
  const text = learnerLines.join(" ").replace(/[^\x20-\x7e]/g, " ");
  const words = text.split(/\s+/).filter((w) => /[a-z]/i.test(w));
  if (words.length < 12) return null;
  const sentences = Math.max(1, learnerLines.filter((l) => /[a-z]/i.test(l)).length);
  const avg = words.length / sentences;
  const longWords = words.filter((w) => w.replace(/[^a-z]/gi, "").length >= 8).length / words.length;
  let score = 0;
  if (avg >= 8) score++;
  if (avg >= 14) score++;
  if (INTERMEDIATE_MARKERS.test(text)) score++;
  if (ADVANCED_MARKERS.test(text)) score += 2;
  if (longWords > 0.12) score++;
  return score >= 4 ? "advanced" : score >= 2 ? "intermediate" : "beginner";
}

/** Move at most one step from the session level (a single session should not jump beginner → advanced). */
export function nextLevel(current: Level, suggested: Level | null): Level {
  if (!suggested) return current;
  const a = LEVELS.indexOf(current), b = LEVELS.indexOf(suggested);
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, a + Math.sign(b - a)))];
}
