// Lip sync, step 1: English spelling -> phonemes (ARPAbet) -> visemes, rule based, plus a small dictionary of common
// words English spells irregularly. Each phoneme has a typical spoken length, so a word's mouth shapes get realistic
// relative timing inside the time the speech engine says the word takes. Pure (no DOM, no three.js).

import type { Viseme } from "./types";

export type Phoneme =
  | "AA" | "AE" | "AH" | "AO" | "AW" | "AY" | "EH" | "ER" | "EY" | "IH" | "IY" | "OW" | "OY" | "UH" | "UW"
  | "B" | "CH" | "D" | "DH" | "F" | "G" | "HH" | "JH" | "K" | "L" | "M" | "N" | "NG" | "P" | "R" | "S" | "SH"
  | "T" | "TH" | "V" | "W" | "Y" | "Z" | "ZH";

export const VOWEL_PHONEMES: ReadonlySet<Phoneme> = new Set(["AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY", "OW", "OY", "UH", "UW"]);
export const isVowelPhoneme = (p: Phoneme) => VOWEL_PHONEMES.has(p);

/** Typical length of each phoneme in seconds at a normal speaking rate (conversational English, rounded). */
export const PHONEME_SECONDS: Readonly<Record<Phoneme, number>> = {
  AA: 0.13, AE: 0.12, AH: 0.07, AO: 0.12, AW: 0.16, AY: 0.16, EH: 0.1, ER: 0.11, EY: 0.14, IH: 0.08, IY: 0.11,
  OW: 0.14, OY: 0.17, UH: 0.08, UW: 0.12,
  B: 0.055, CH: 0.09, D: 0.05, DH: 0.045, F: 0.08, G: 0.055, HH: 0.05, JH: 0.08, K: 0.06, L: 0.06, M: 0.065,
  N: 0.06, NG: 0.07, P: 0.065, R: 0.06, S: 0.09, SH: 0.1, T: 0.055, TH: 0.07, V: 0.06, W: 0.06, Y: 0.05, Z: 0.07,
  ZH: 0.08,
};

/**
 * The mouth shapes of a phoneme, in order with the share of its time each takes (diphthongs glide: "AY" = open then
 * spread). HH has none of its own: the mouth already takes the shape of the vowel after it.
 */
export const PHONEME_VISEMES: Readonly<Record<Phoneme, readonly (readonly [Viseme, number])[]>> = {
  AA: [["aa", 1]], AE: [["aa", 1]], AH: [["aa", 1]], AO: [["O", 1]], AW: [["aa", 0.6], ["U", 0.4]],
  AY: [["aa", 0.6], ["I", 0.4]], EH: [["E", 1]], ER: [["RR", 1]], EY: [["E", 0.65], ["I", 0.35]], IH: [["I", 1]],
  IY: [["I", 1]], OW: [["O", 0.65], ["U", 0.35]], OY: [["O", 0.6], ["I", 0.4]], UH: [["U", 1]], UW: [["U", 1]],
  B: [["PP", 1]], M: [["PP", 1]], P: [["PP", 1]], F: [["FF", 1]], V: [["FF", 1]], TH: [["TH", 1]], DH: [["TH", 1]],
  T: [["DD", 1]], D: [["DD", 1]], K: [["kk", 1]], G: [["kk", 1]], NG: [["kk", 1]], CH: [["CH", 1]], JH: [["CH", 1]],
  SH: [["CH", 1]], ZH: [["CH", 1]], S: [["SS", 1]], Z: [["SS", 1]], N: [["nn", 1]], L: [["nn", 1]], R: [["RR", 1]],
  W: [["U", 1]], Y: [["I", 1]], HH: [],
};

// Common words English spells irregularly (and the tutor says often). Space-separated ARPAbet.
const DICT: Record<string, string> = {
  a: "AH", the: "DH AH", to: "T UW", too: "T UW", two: "T UW", you: "Y UW", your: "Y AO R", "you're": "Y AO R",
  of: "AH V", one: "W AH N", once: "W AH N S", are: "AA R", is: "IH Z", was: "W AA Z", were: "W ER", "i": "AY",
  do: "D UW", does: "D AH Z", done: "D AH N", said: "S EH D", says: "S EH Z", have: "HH AE V", give: "G IH V",
  live: "L IH V", love: "L AH V", come: "K AH M", some: "S AH M", what: "W AH T", who: "HH UW", whose: "HH UW Z",
  where: "W EH R", there: "DH EH R", their: "DH EH R", they: "DH EY", eye: "AY", hello: "HH AH L OW",
  okay: "OW K EY", ok: "OW K EY", english: "IH NG G L IH SH", barfi: "B AA R F IY", good: "G UH D", great: "G R EY T",
  again: "AH G EH N", people: "P IY P AH L", water: "W AO T ER", friend: "F R EH N D", friends: "F R EH N D Z",
  school: "S K UW L", because: "B IH K AH Z", very: "V EH R IY", please: "P L IY Z", thank: "TH AE NG K",
  thanks: "TH AE NG K S", yes: "Y EH S", no: "N OW", learn: "L ER N", word: "W ER D", words: "W ER D Z",
  world: "W ER L D", work: "W ER K", sure: "SH UH R", door: "D AO R", four: "F AO R", our: "AW ER", hour: "AW ER",
  would: "W UH D", could: "K UH D", should: "SH UH D", eight: "EY T", laugh: "L AE F", tough: "T AH F",
  enough: "IH N AH F", through: "TH R UW", though: "DH OW", thought: "TH AO T", buy: "B AY", busy: "B IH Z IY",
  women: "W IH M IH N", woman: "W UH M AH N", any: "EH N IY", many: "M EH N IY", only: "OW N L IY",
  every: "EH V R IY", answer: "AE N S ER", question: "K W EH S CH AH N", listen: "L IH S AH N", often: "AO F AH N",
  little: "L IH T AH L", talk: "T AO K", walk: "W AO K", know: "N OW", knew: "N UW", now: "N AW", how: "HH AW",
  here: "HH IY R", been: "B IH N", break: "B R EY K", head: "HH EH D", read: "R IY D", bread: "B R EH D",
  idea: "AY D IY AH", today: "T AH D EY", tomorrow: "T AH M AA R OW", mr: "M IH S T ER", mrs: "M IH S IH Z",
  dari: "D AA R IY", pashto: "P AA SH T OW", afghanistan: "AE F G AE N IH S T AE N", kabul: "K AA B UH L",
  sentence: "S EH N T AH N S", practice: "P R AE K T IH S", nice: "N AY S", well: "W EH L", wonderful: "W AH N D ER F AH L",
  try: "T R AY", mother: "M AH DH ER", brother: "B R AH DH ER", other: "AH DH ER", father: "F AA DH ER",
  want: "W AA N T", wash: "W AA SH", talking: "T AO K IH NG", walking: "W AO K IH NG", my: "M AY", by: "B AY", why: "W AY", fly: "F L AY", cry: "K R AY", sky: "S K AY", hi: "HH AY",
};

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

// Letter-to-sound rules, tried longest first at each position. `before`/`after` test the letters around the match
// (regexes anchored to the neighbouring text). Order matters inside the list: earlier rules win.
interface Rule { g: string; p: string; after?: RegExp; before?: RegExp }
const R = (g: string, p: string, after?: RegExp, before?: RegExp): Rule => ({ g, p, after, before });
const RULES: Rule[] = [
  R("tion", "SH AH N"), R("sion", "ZH AH N", undefined, /[aeiou]$/), R("sion", "SH AH N"), R("ture", "CH ER"),
  R("ough", "AH F", /^$/), R("ough", "OW"), R("augh", "AO"), R("eigh", "EY"), R("igh", "AY"),
  R("tch", "CH"), R("dge", "JH"), R("sch", "S K"), R("ear", "IH R", /^$/), R("ear", "ER", /^[ln]/),
  R("ing", "IH NG", /^(s)?$/), R("ous", "AH S", /^$/), R("ful", "F AH L", /^(ly|ness)?$/),
  R("ck", "K"), R("ch", "CH"), R("sh", "SH"), R("ph", "F"), R("th", "TH"), R("wh", "W"), R("qu", "K W"),
  R("nk", "NG K"), R("ng", "N JH", /^e/), R("ng", "NG"), R("gh", "", /^$/), R("gh", "G", undefined, /^$/), R("gh", ""),
  R("kn", "N", undefined, /^$/), R("wr", "R", undefined, /^$/), R("mb", "M", /^$/),
  R("ee", "IY"), R("ea", "IY"), R("ie", "IY", /./), R("ie", "AY"), R("ei", "IY"), R("ey", "IY", /^$/),
  R("oo", "UW"), R("ou", "AW"), R("ow", "OW", /^(s|n|ed)?$/), R("ow", "AW"), R("oi", "OY"), R("oy", "OY"),
  R("ai", "EY"), R("ay", "EY"), R("au", "AO"), R("aw", "AO"), R("oa", "OW"), R("ew", "UW"), R("ue", "UW"),
  R("ar", "AA R"), R("or", "AO R"), R("er", "ER"), R("ir", "ER"), R("ur", "ER"),
  R("le", "AH L", /^s?$/, /[^aeiou]$/), R("ed", "D", /^$/, /[^aeioutd]$/), R("es", "IH Z", /^$/, /(s|x|z|ch|sh)$/),
  R("es", "Z", /^$/, /[^aeiou]e?$/),
  R("ss", "S"), R("ll", "L"), R("tt", "T"), R("pp", "P"), R("bb", "B"), R("dd", "D"), R("ff", "F"), R("mm", "M"),
  R("nn", "N"), R("rr", "R"), R("zz", "Z"), R("gg", "G"), R("cc", "K S", /^[eiy]/), R("cc", "K"),
  // magic e: vowel + one consonant + final e ("make", "time", "home", "cute", "these")
  R("a", "EY", /^[^aeiouwy]e$/), R("i", "AY", /^[^aeiouwy]e$/), R("o", "OW", /^[^aeiouwy]e$/),
  R("u", "UW", /^[^aeiouwy]e$/), R("e", "IY", /^[^aeiouwy]e$/),
  R("c", "S", /^[eiy]/), R("g", "JH", /^[eiy]/, /./), R("x", "K S"), R("y", "Y", /^[aeiou]/, /^$/),
  R("y", "IY", /^$/, /[^aeiou].+$/), R("y", "AY", /^$/), R("y", "IH"),
  R("e", "IY", /^$/, /^[^aeiouy]{1,2}$/),   // he, she, me, we, be
  R("e", "", /^$/, /^(?=.*[aeiouy]).{2,}$/),   // a final silent e ("make", "time"), not in "she", "be"
  R("o", "OW", /^$/), R("a", "AH", /^$/), R("a", "AE"), R("e", "EH"), R("i", "IH"), R("o", "AA"), R("u", "AH"),
  R("b", "B"), R("c", "K"), R("d", "D"), R("f", "F"), R("g", "G"), R("h", "HH"), R("j", "JH"), R("k", "K"),
  R("l", "L"), R("m", "M"), R("n", "N"), R("p", "P"), R("q", "K"), R("r", "R"), R("s", "S"), R("t", "T"),
  R("v", "V"), R("w", "W"), R("z", "Z"),
];

/** Lower-case letters of a word (digits spoken as number words, apostrophes and punctuation dropped). */
export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[’']/g, "").replace(/\d/g, (d) => NUMBERS[Number(d)]).replace(/[^a-z]/g, "");
}

/** The phonemes of one word: the dictionary when it knows the word, else the letter-to-sound rules. */
export function wordPhonemes(word: string): Phoneme[] {
  const raw = word.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9']/g, "");
  const dictHit = DICT[raw] ?? DICT[raw.replace(/'/g, "")];
  if (dictHit) return dictHit.split(" ") as Phoneme[];
  const w = normalizeWord(word);
  if (!w) return [];
  if (DICT[w]) return DICT[w].split(" ") as Phoneme[];
  // a plural or past form of a dictionary word ("friends", "words" are listed; "talks", "loved" are not)
  const stem = /^(.+?)(s|ed|ing)$/.exec(w);
  if (stem && DICT[stem[1]]) return [...(DICT[stem[1]].split(" ") as Phoneme[]), ...(stem[2] === "s" ? ["Z"] : stem[2] === "ed" ? ["D"] : ["IH", "NG"]) as Phoneme[]];
  const out: Phoneme[] = [];
  let i = 0;
  while (i < w.length) {
    const before = w.slice(0, i);
    let hit: Rule | null = null;
    for (const r of RULES) {
      if (!w.startsWith(r.g, i)) continue;
      const after = w.slice(i + r.g.length);
      if (r.after && !r.after.test(after)) continue;
      if (r.before && !r.before.test(before)) continue;
      hit = r; break;
    }
    if (!hit) { i++; continue; }
    if (hit.p) for (const p of hit.p.split(" ") as Phoneme[]) if (out[out.length - 1] !== p || isVowelPhoneme(p)) out.push(p);
    i += hit.g.length;
  }
  return out;
}

/** A phoneme sequence's mouth shapes with their relative lengths (seconds at rate 1), repeats merged. */
export interface VisemeSpan { v: Viseme; s: number }
export function phonemeSpans(ph: readonly Phoneme[]): VisemeSpan[] {
  const out: VisemeSpan[] = [];
  ph.forEach((p, i) => {
    let parts = PHONEME_VISEMES[p];
    // h: the mouth is already in the next vowel's shape
    if (!parts.length) { const next = ph.slice(i + 1).find(isVowelPhoneme); parts = next ? [[PHONEME_VISEMES[next][0][0], 1]] : [["aa", 1]]; }
    for (const [v, share] of parts) {
      const s = PHONEME_SECONDS[p] * share;
      const last = out[out.length - 1];
      if (last && last.v === v) last.s += s; else out.push({ v, s });
    }
  });
  return out;
}
