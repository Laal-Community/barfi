// German nouns: der/die/das colours, plurals («der Tisch, die Tische») and the "Which article?" drill.
// The colours: der blue, die red, das green, plural (always «die») the same red as die. Colour is never the only
// sign: each coloured noun carries a small marker letter, the last letter of its article (deR, diE, daS), so a
// learner who cannot tell the colours apart still sees the article. Everything here is read from the course's own
// concepts (and their plural, from scripts/de_plurals.py): nothing guesses a gender from a word's ending.
import type { Lang, Lesson, Question } from "../content/schema";
import { hash } from "./text";

export type Article = "der" | "die" | "das";
/** m (der), f (die), n (das), pl (a plural: always «die»). */
export type Gender = "m" | "f" | "n" | "pl";
export const ARTICLES: readonly Article[] = ["der", "die", "das"];
export const GENDER_OF: Record<Article, Gender> = { der: "m", die: "f", das: "n" };
/** The article a gender shows (a plural takes «die»). */
export const ARTICLE_OF: Record<Gender, Article> = { m: "der", f: "die", n: "das", pl: "die" };
/** The marker letter next to a coloured noun: the article's last letter (deR, diE, daS; plural «die» too). */
export const MARK: Record<Gender, string> = { m: "r", f: "e", n: "s", pl: "e" };

type Concept = Lesson["concept"][number];

/** A German course: read aloud in German (its course.json `speech` is de-DE). */
export const isGermanCourse = (c: { id?: string; speech?: string } | null | undefined) => !!c && (c.id === "de" || /^de(-|$)/i.test(c.speech ?? ""));

const CAP = /^[A-ZÄÖÜ][\p{L}-]*$/u;
const LOW = /^[a-zäöüß][\p{L}-]*$/u;
/** «der Tisch», «die künstliche Intelligenz»: an article, up to two lowercase words, then one capitalised noun. */
export function parseNounTerm(term: string): { article: Article; noun: string; adjectives: string[] } | null {
  const w = term.trim().split(/\s+/);
  if (w.length < 2 || w.length > 4) return null;
  const art = w[0].toLowerCase();
  if (!(ARTICLES as readonly string[]).includes(art)) return null;
  const noun = w[w.length - 1], mid = w.slice(1, -1);
  if (!CAP.test(noun) || !mid.every((x) => LOW.test(x))) return null;
  return { article: art as Article, noun, adjectives: mid };
}

/** The gender of a concept that is a noun (null for anything else: verbs, phrases, «Das passt mir nicht.»). */
export function conceptGender(c: Pick<Concept, "term"> & Partial<Pick<Concept, "article" | "pluralOnly">>): Gender | null {
  const p = parseNounTerm(c.term);
  if (p) return c.pluralOnly ? "pl" : GENDER_OF[p.article];
  if (c.article) return c.pluralOnly ? "pl" : GENDER_OF[c.article];
  return null;
}

/** The noun word of a concept («Tisch» in «der Tisch», «Apfel» in «A – Apfel»), or null. */
function nounWord(c: Pick<Concept, "term">): string | null {
  const p = parseNounTerm(c.term);
  if (p) return p.noun;
  const last = c.term.trim().split(/\s+/).pop() ?? "";
  return CAP.test(last) ? last : null;
}

/** How a concept is shown: «der Tisch, die Tische» (the singular only when no plural is known). */
export const withPlural = (c: Pick<Concept, "term"> & Partial<Pick<Concept, "plural">>) => (c.plural ? `${c.term}, ${c.plural}` : c.term);

/** Every noun the course teaches, by its written form, with its gender (plural forms as "pl"). */
export type NounIndex = ReadonlyMap<string, Gender>;
const memo = new WeakMap<object, NounIndex>();
export function nounIndex(course: { lessons: Record<string, Lesson> }): NounIndex {
  const hit = memo.get(course);
  if (hit) return hit;
  const out = new Map<string, Gender>();
  for (const l of Object.values(course.lessons)) for (const c of l.concept) {
    const g = conceptGender(c), n = nounWord(c);
    if (!g || !n) continue;
    if (!out.has(n)) out.set(n, g);
    const pl = c.plural ? parseNounTerm(c.plural)?.noun : null;
    if (pl && !out.has(pl)) out.set(pl, "pl");
  }
  memo.set(course, out);
  return out;
}

/** A piece of text, coloured when it is a noun (with its article when the article right before it matches). */
export interface Run { text: string; gender?: Gender }

const PUNCT = /^([«"„“(]*)(.*?)([.,!?;:»"“”)]*)$/u;
/**
 * Colour the nouns of a German sentence. Only nouns the course teaches are coloured, with the gender the course
 * gives them (so «mit der Frau» colours «Frau» as die: the gender, never the case form). The article before a noun
 * joins its colour when it is that noun's own article (der/die/das). The first word is never coloured: a sentence
 * may begin with a verb spelt like a noun («Essen Sie …»).
 */
export function colourRuns(text: string, nouns: NounIndex | null): Run[] {
  const whole = text.trim().toLowerCase();
  if ((ARTICLES as readonly string[]).includes(whole)) return [{ text, gender: GENDER_OF[whole as Article] }];
  if (!nouns || !nouns.size) return [{ text }];
  // Words sit at the even places (split with a captured separator), the whitespace between them at the odd ones.
  const tokens = text.split(/(\s+)/);
  const pieces: Run[][] = tokens.map((t) => [{ text: t }]);
  let word = -1;
  for (let i = 0; i < tokens.length; i += 2) {
    if (!tokens[i]) continue;
    word++;
    const [, lead, core, trail] = PUNCT.exec(tokens[i]) ?? [tokens[i], "", tokens[i], ""];
    const g = word > 0 ? nouns.get(core) : undefined;
    if (!g) continue;
    const prev = i >= 2 ? PUNCT.exec(tokens[i - 2]) : null;
    const joins = !!prev && !prev[3] && !lead && prev[2].toLowerCase() === ARTICLE_OF[g] && !pieces[i - 2].some((r) => r.gender);
    pieces[i] = [{ text: lead }, { text: core, gender: g }, { text: trail }];
    if (joins) {
      pieces[i - 2] = [{ text: prev![1] }, { text: prev![2], gender: g }];
      pieces[i - 1] = [{ text: tokens[i - 1], gender: g }];
    }
  }
  const runs: Run[] = [];
  for (const r of pieces.flat()) {
    if (!r.text) continue;
    const last = runs[runs.length - 1];
    if (last && last.gender === r.gender) last.text += r.text; else runs.push(r.gender ? { text: r.text, gender: r.gender } : { text: r.text });
  }
  return runs;
}

/** A whole concept term: one coloured run when it is a noun. */
export function termRuns(c: Pick<Concept, "term"> & Partial<Pick<Concept, "article" | "pluralOnly">>): Run[] {
  const g = conceptGender(c);
  return [g ? { text: c.term, gender: g } : { text: c.term }];
}

// ------------------------------------------------------------------ the "Which article?" drill

const DRILL: Record<Lang, { prompt: string; retry: string }> = {
  fa: { prompt: "حرف تعریف (Artikel) درست کدام است: der، die یا das؟", retry: "رنگ‌ها کمک می‌کنند: der آبی، die سرخ، das سبز." },
  ps: { prompt: "سم آرټیکل (Artikel) کوم دی: der، die که das؟", retry: "رنګونه مرسته کوي: der آبي، die سور، das زرغون." },
};

/** Nouns of a lesson that the drill can ask: one article and one noun (no adjective that gives the article away), singular. */
export const drillNouns = (lesson: Lesson) => lesson.concept.filter((c) => { const p = parseNounTerm(c.term); return !!p && !p.adjectives.length && !c.pluralOnly; });

/**
 * "Which article?" for a lesson's nouns: «Tisch» with its meaning, choose der, die or das (always in that order, so
 * the buttons keep their colours in the same places). At most `max` per lesson, picked the same way every time.
 */
export function articleQuestions(lessonId: string, lesson: Lesson, lang: Lang, max = 2): { id: string; q: Question }[] {
  const nouns = drillNouns(lesson).map((c, i) => ({ c, h: hash(`${lessonId}:art:${i}`) })).sort((a, b) => a.h - b.h).slice(0, max).map((x) => x.c);
  const t = DRILL[lang] ?? DRILL.fa;
  return nouns.map((c) => {
    const p = parseNounTerm(c.term)!;
    const q: Question = {
      type: "mcq", prompt: t.prompt, intro: `${c.emoji} ${c.meaning}`, quote: p.noun,
      options: [...ARTICLES], answer: ARTICLES.indexOf(p.article), success: withPlural(c), retry: t.retry,
    };
    // A stable id from the noun itself, so a mistake is remembered for that noun.
    return { id: `${lessonId}#art-${p.noun}`, q };
  });
}

/** An "article" question: its options are exactly der, die, das. */
export const isArticleQuestion = (q: Question) => q.type === "mcq" && q.options.length === 3 && q.options.every((o, i) => o === ARTICLES[i]);
