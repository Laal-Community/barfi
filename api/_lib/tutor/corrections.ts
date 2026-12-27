// Big mistakes are corrected out loud; small slips are not (owner rule, Dec 2026: "when the learner makes a BIG
// mistake, Barfi must correct them by voice — briefly say what was wrong and the right form, and let them try again —
// instead of only showing a red line and moving on. Gentle and encouraging, not strict: small slips get no spoken
// correction (or just a light hint), only real, meaning-changing mistakes; never more than one correction per turn.")
//
// How a correction is judged (judgeSeverity):
//   * trivial: only articles (a/an/the), capitals, punctuation or contractions differ → always "minor".
//   * the words that changed are compared: a different form of the same word (go/goes, play/played, is/are,
//     go/went/goed, child/children) or a small swapped word (at/in) is a "form slip"; any other changed, missing or
//     extra word is a "real change" (I have 15 years → I am 15 years old; kitchen → chicken).
//   * heuristic: major when there is at least one real change, or three or more form slips (the sentence is broken).
//   * the model's own "severity" is used when it gave one, but kept gentle: a "major" with no real change and at most
//     one slip is downgraded to minor, and a "minor" is upgraded only when two or more real changes show it is not.
//   * pronunciation corrections are never spoken as big mistakes (the app only has the speech recogniser's text), and
//     neither are corrections of a line the recogniser was unsure about (confidence under 0.6).
// What a big mistake does (applyCorrection): Barfi's spoken line becomes a short, warm correction that names the wrong
// part and the right form and asks the learner to try again, unless the model's own line already does exactly that.
// Never twice in a row (after one retry Barfi just models the right form and carries on), and not in the last 40 s.
import type { Correction, Turn, TurnReply } from "./contract.js";

export type Severity = "minor" | "major";

const ARTICLES = new Set(["a", "an", "the"]);
const CONTRACTIONS: [RegExp, string][] = [
  [/\b(i)'m\b/g, "$1 am"], [/\b(\w+)'re\b/g, "$1 are"], [/\b(\w+)'ve\b/g, "$1 have"], [/\b(\w+)'ll\b/g, "$1 will"],
  [/\b(\w+)'d\b/g, "$1 would"], [/\bcan't\b/g, "can not"], [/\bwon't\b/g, "will not"], [/\b(\w+)n't\b/g, "$1 not"],
  [/\b(he|she|it|that|what|there|here|who)'s\b/g, "$1 is"], [/\bcannot\b/g, "can not"],
];
/** Families of forms of one word that a learner mixes up (a form slip, not a meaning change). */
const FAMILIES: string[][] = [
  ["am", "is", "are", "was", "were", "be", "been", "being"], ["do", "does", "did", "done"], ["have", "has", "had"],
  ["go", "goes", "went", "gone", "goed", "going"], ["eat", "eats", "ate", "eaten", "eated"], ["see", "sees", "saw", "seen", "seed"],
  ["come", "comes", "came", "comed"], ["get", "gets", "got", "getted", "gotten"], ["make", "makes", "made", "maked"],
  ["take", "takes", "took", "taken", "taked"], ["buy", "buys", "bought", "buyed"], ["write", "writes", "wrote", "written", "writed"],
  ["drink", "drinks", "drank", "drunk", "drinked"], ["run", "runs", "ran", "runned"], ["say", "says", "said", "sayed"],
  ["know", "knows", "knew", "known", "knowed"], ["think", "thinks", "thought", "thinked"], ["give", "gives", "gave", "given", "gived"],
  ["i", "me", "my", "mine"], ["he", "him", "his"], ["she", "her", "hers"], ["we", "us", "our"], ["they", "them", "their"],
  ["this", "these"], ["that", "those"], ["much", "many"], ["child", "children", "childs"], ["man", "men", "mans"],
  ["woman", "women", "womans"], ["person", "people"], ["good", "better", "best", "gooder"], ["bad", "worse", "worst"],
];
const SMALL_WORDS = new Set(["in", "on", "at", "to", "for", "of", "from", "with", "by", "into", "onto", "about"]);

const words = (s: string) => {
  let t = s.toLowerCase().replace(/[’`]/g, "'");
  for (const [re, to] of CONTRACTIONS) t = t.replace(re, to);
  return t.replace(/[^a-z0-9' ]/g, " ").split(/\s+/).filter(Boolean);
};

function lev(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Two words that are forms of one word, or two small words swapped (a slip, not a change of meaning). */
export function isFormSlip(a: string, b: string): boolean {
  if (a === b) return true;
  if (FAMILIES.some((f) => f.includes(a) && f.includes(b))) return true;
  if (SMALL_WORDS.has(a) && SMALL_WORDS.has(b)) return true;
  const short = Math.min(a.length, b.length);
  // same stem: play/played, book/books, happy/happily, big/bigger; not cat/car (short words that only share a letter)
  if (short >= 3 && (a.startsWith(b) || b.startsWith(a)) && Math.abs(a.length - b.length) <= 3) return true;
  if (short >= 4 && a.slice(0, 4) === b.slice(0, 4) && lev(a, b) <= 3) return true;
  return false;
}

/** Words of `a` not in the longest common subsequence with `b` (removed), and words of `b` not in it (added). */
function diff(a: string[], b: string[]): { removed: string[]; added: string[] } {
  const L = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const removed: string[] = [], added: string[] = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) removed.push(a[i++]); else added.push(b[j++]);
  }
  return { removed: [...removed, ...a.slice(i)], added: [...added, ...b.slice(j)] };
}

export interface CorrectionAnalysis { trivial: boolean; realChanges: number; formSlips: number; moved: number }

/** What changed between what the learner said and the better sentence (articles, case and punctuation ignored). */
export function analyse(said: string, better: string): CorrectionAnalysis {
  const a = words(said).filter((w) => !ARTICLES.has(w)), b = words(better).filter((w) => !ARTICLES.has(w));
  if (a.join(" ") === b.join(" ")) return { trivial: true, realChanges: 0, formSlips: 0, moved: 0 };
  const { removed, added } = diff(a, b);
  let moved = 0, formSlips = 0;
  const rem = [...removed];
  const add: string[] = [];
  for (const w of added) { const k = rem.indexOf(w); if (k >= 0) { rem.splice(k, 1); moved++; } else add.push(w); }
  // pair each removed word with an added word it is a form of
  const left: string[] = [];
  for (const r of rem) { const k = add.findIndex((w) => isFormSlip(r, w)); if (k >= 0) { add.splice(k, 1); formSlips++; } else left.push(r); }
  // a lone missing/extra small word (a preposition) is a slip too
  const smallOnly = (xs: string[]) => xs.filter((w) => SMALL_WORDS.has(w)).length;
  const smallLeft = smallOnly(left) + smallOnly(add);
  formSlips += smallLeft;
  const realChanges = Math.max(left.length - smallOnly(left), add.length - smallOnly(add)) + (moved >= 2 ? 1 : 0);
  return { trivial: false, realChanges, formSlips: formSlips + (moved === 1 ? 1 : 0), moved };
}

const SEVERITIES: readonly Severity[] = ["minor", "major"];

/** "major" for a real, meaning-changing mistake, "minor" for a small slip (see the header for the rules). */
export function judgeSeverity(c: Pick<Correction, "said" | "better" | "kind">, modelSays?: unknown): Severity {
  if (c.kind === "pronunciation") return "minor";
  const x = analyse(c.said, c.better);
  if (x.trivial) return "minor";
  const heuristic: Severity = x.realChanges >= 1 || x.formSlips >= 3 ? "major" : "minor";
  const model = SEVERITIES.includes(modelSays as Severity) ? (modelSays as Severity) : null;
  if (model === "major") return x.realChanges === 0 && x.formSlips <= 1 ? "minor" : "major";
  if (model === "minor") return x.realChanges >= 2 ? "major" : "minor";
  return heuristic;
}

/** Barfi asked the learner to say it again (in the spoken line). */
export const ASKS_RETRY = /\b(try (it |that |saying it |saying that )?again|say (it|that) again|one more time|give it another try|try once more)\b/i;

/** The spoken line already gives the right form (its changed words are in it). */
export function speaksBetter(say: string, c: Pick<Correction, "said" | "better">): boolean {
  const s = ` ${words(say).join(" ")} `;
  const { added } = diff(words(c.said), words(c.better));
  const key = added.filter((w) => !ARTICLES.has(w));
  return key.length ? key.every((w) => s.includes(` ${w} `)) : s.includes(` ${words(c.better).join(" ")} `);
}

/** The short wrong part and right part of a correction for speaking ("have 15 years" → "am 15 years old"). */
export function spokenParts(c: Pick<Correction, "said" | "better">): { wrong: string; right: string } {
  const a = c.said.replace(/[.!?]+$/, "").split(/\s+/).filter(Boolean), b = c.better.replace(/[.!?]+$/, "").split(/\s+/).filter(Boolean);
  const n = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
  let p = 0; while (p < a.length && p < b.length && n(a[p]) === n(b[p])) p++;
  let s = 0; while (s < a.length - p && s < b.length - p && n(a[a.length - 1 - s]) === n(b[b.length - 1 - s])) s++;
  const wrong = a.slice(p, a.length - s), right = b.slice(p, b.length - s);
  // a short fragment is easier to hear; a long one (or a reordered sentence) is said whole
  if (!right.length || right.length > 5 || wrong.length > 5 || (p === 0 && s <= 1)) return { wrong: c.said.replace(/[.!?]+$/, ""), right: c.better.replace(/[.!?]+$/, "") };
  return { wrong: wrong.join(" "), right: right.join(" ") };
}

const OPENERS = ["Good try!", "Nearly!", "Almost!", "Nice try!"];
const RETRIES = ["Can you try saying it again?", "Can you say it again?", "Want to try it once more?"];

/** A short, warm spoken correction: what was wrong, the right form, and an invitation to try again. */
export function spokenCorrection(c: Pick<Correction, "said" | "better">, seed = 0): string {
  const { wrong, right } = spokenParts(c);
  const open = OPENERS[seed % OPENERS.length], again = RETRIES[seed % RETRIES.length];
  const fix = wrong && wrong !== right && wrong.split(/\s+/).length <= 5 ? `We don't say "${wrong}", we say "${right}".` : `We say "${c.better.replace(/[.!?]+$/, "")}".`;
  return `${open} ${fix} ${again}`;
}

export interface CorrectionContext { history: Turn[]; confidence: number | null; secondsLeft: number }

/**
 * Applies the big-vs-small rule to one turn's reply: the correction gets its severity, and a big one is spoken (with
 * a retry invitation, `retry: true`). Small slips keep Barfi's own line (a casual recast at most). One correction per
 * turn by construction (TurnReply holds one).
 */
export function applyCorrection(reply: TurnReply, ctx: CorrectionContext, modelSeverity?: unknown): TurnReply {
  const c = reply.correction;
  if (!c) return { ...reply, retry: false };
  const unsure = ctx.confidence !== null && ctx.confidence < 0.6;
  const severity: Severity = unsure ? "minor" : judgeSeverity(c, modelSeverity ?? c.severity);
  const correction: Correction = { ...c, severity };
  if (severity === "minor") return { ...reply, correction, retry: false };
  const lastBarfi = [...ctx.history].reverse().find((t) => t.role === "barfi");
  const justAskedRetry = !!lastBarfi && ASKS_RETRY.test(lastBarfi.text);
  if (ctx.secondsLeft < 40 || justAskedRetry) {
    // no second retry in a row (and none while saying goodbye): model the right form gently and carry on
    const say = speaksBetter(reply.say, c) ? reply.say : `${`We say "${c.better.replace(/[.!?]+$/, "")}".`} ${reply.say}`;
    return { ...reply, say, correction, retry: false, mood: "encourage" };
  }
  if (speaksBetter(reply.say, c) && ASKS_RETRY.test(reply.say)) return { ...reply, correction, retry: true, mood: "encourage" };
  return { ...reply, say: spokenCorrection(c, ctx.history.length), correction, retry: true, mood: "encourage" };
}
