// The order questions are asked in, per session. Content is authored in a fixed order, and true/false items often
// in pairs (a false statement, then its true correction: «Today is Friday» = "see you tomorrow" is false, «See you
// tomorrow» = "see you tomorrow" is true). Asked in that order, "the first one is always false and the second one is
// always true" (owner report, 2026-12-21). So every session shuffles its questions:
//   * Only question steps move, and only into slots other questions held: the intro, teaching sections, match board,
//     listening, word building and code steps stay where the lesson put them.
//   * Word and phrase questions trade places with each other, sentence and paragraph questions with each other, so
//     the difficulty curve (lib/curve) still goes from words to sentences (true/false items count as word work).
//     Reading questions stay after their text.
//   * Two true/false items are kept out of neighbouring steps when the shuffle allows it, so a correction never
//     comes straight after the statement it corrects.
// What is asked, and every question id (mistakes, spaced repetition), stays exactly the same; only the order changes.
// The True and False buttons keep their places (True first, keys 1 and 2), so the answer is never in the layout.
import type { Step } from "../exercises/common";
import { atLeastSentence, sizeOfQuestion } from "./curve";
import { hash } from "./text";

/** A small seeded generator (mulberry32): the same seed gives the same order, every new session a new one. */
export function seededRandom(seed: string | number): () => number {
  let a = (typeof seed === "number" ? seed : hash(seed)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const r = [...list];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

type QStep = Extract<Step, { kind: "question" }>;
const isQ = (s: Step): s is QStep => s.kind === "question";
const isTf = (s: Step) => isQ(s) && s.q.type === "tf";
/**
 * Which slots a question may move between: reading questions never move; the rest by word or sentence size. A
 * true/false item always joins the word slots (it is the lightest question whatever its length), so a statement and
 * its correction of different lengths still trade places.
 */
const groupOf = (s: QStep) => (s.q.passage ? null : s.q.type === "tf" || !atLeastSentence(sizeOfQuestion(s.q)) ? "word" : "sentence");
/** True/false items sitting next to each other. */
const tfNeighbours = (steps: readonly Step[]) => steps.reduce((n, s, i) => n + (i > 0 && isTf(s) && isTf(steps[i - 1]) ? 1 : 0), 0);

/** Tries at keeping true/false items apart before taking the best order found. */
export const SPREAD_TRIES = 24;

/** The session's steps with their questions in a fresh order (see the top of this file). */
export function orderQuestions(steps: readonly Step[], rand: () => number): Step[] {
  const slots = new Map<string, number[]>();
  steps.forEach((s, i) => {
    if (!isQ(s)) return;
    const g = groupOf(s);
    if (g) slots.set(g, [...(slots.get(g) ?? []), i]);
  });
  if (![...slots.values()].some((idx) => idx.length > 1)) return [...steps];
  let best: Step[] = [...steps], bestScore = Infinity;
  for (let t = 0; t < SPREAD_TRIES && bestScore > 0; t++) {
    const out = [...steps];
    for (const idx of slots.values()) shuffled(idx.map((i) => steps[i]), rand).forEach((s, k) => { out[idx[k]] = s; });
    const score = tfNeighbours(out);
    if (score < bestScore) { best = out; bestScore = score; }
  }
  return best;
}
