// Goethe practice exams: one mock exam per German level (A1, A2, B1, B2, C1), shaped like the Goethe-Zertifikat
// with three parts (Lesen, Hören, Schreiben), a time limit and a 60% pass mark. Practice only, never called
// official. Built from the level's own material (its unit exams, lesson sentences and each unit's more.json reading
// and sentences), with the exercise types the app already has: multiple choice with a text (Lesen), multiple
// choice on what the voice reads and typing what you hear (Hören), typed answers and building a sentence (Schreiben).
// Each attempt picks a fresh set (seeded per session), so a retake is not the same paper.
// The Turkish course has the same practice exams in the shape of the Türkçe Yeterlik Sınavı (TYS): Okuma, Dinleme and
// Yazma, ids «tys-a1» and so on, again practice only and never official. German-only parts (the der/die/das drill)
// never come into either: every item is from the course's own material.
import type { Course, CourseOutline } from "../content";
import type { Lang, Question } from "../content/schema";
import type { GoethePart, Step } from "../exercises/common";
import type { PathItem } from "./path";
import { unitExam } from "./curve";
import { oneSentence, phrasesOf, plain, wordsOf, type Phrase } from "./exercises";
import { GOETHE_PASS_PERCENT } from "./session";
import { isGermanCourse } from "./german";
import { LANGUAGE_NAME } from "../content";

export const GOETHE_LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type GoetheLevel = (typeof GOETHE_LEVELS)[number];
export const GOETHE_PREFIX = "goethe-";
/** The Turkish course's practice exams (TYS-style). */
export const TYS_PREFIX = "tys-";
export { GOETHE_PASS_PERCENT };
/** A Turkish course: read aloud in Turkish (its course.json `speech` is tr-TR). */
export const isTurkishCourse = (c: { id?: string; speech?: string } | null | undefined) => !!c && (c.id === "tr" || /^tr(-|$)/i.test(c.speech ?? ""));
/** The id prefix of a course's practice exams: «goethe-» for German, «tys-» for Turkish, null for courses without them. */
export const examPrefixOf = (c: { id?: string; speech?: string } | null | undefined) => (isGermanCourse(c) ? GOETHE_PREFIX : isTurkishCourse(c) ? TYS_PREFIX : null);
/** Whether a course has practice exams (German: Goethe; Turkish: TYS). */
export const hasPracticeExams = (c: { id?: string; speech?: string } | null | undefined) => !!examPrefixOf(c);
/** The completed-list id of a German level's practice exam («goethe-b1»). */
export const goetheId = (level: string) => `${GOETHE_PREFIX}${level.toLowerCase()}`;
/** The completed-list id of a level's practice exam in a course: «goethe-b1» in German, «tys-b1» in Turkish. */
export const practiceExamId = (level: string, course?: { id?: string; speech?: string } | string | null) => {
  const c = typeof course === "string" ? { id: course } : course;
  return `${(c && examPrefixOf(c)) || GOETHE_PREFIX}${level.toLowerCase()}`;
};
export const isGoetheId = (id: string | undefined | null) => !!id && (id.startsWith(GOETHE_PREFIX) || id.startsWith(TYS_PREFIX));
export const levelOfGoetheId = (id: string) => id.slice(id.startsWith(TYS_PREFIX) ? TYS_PREFIX.length : GOETHE_PREFIX.length).toUpperCase();
/** Minutes per level: longer texts and sentences take longer. */
export const GOETHE_MINUTES: Record<GoetheLevel, number> = { A1: 15, A2: 18, B1: 20, B2: 25, C1: 30 };
/** Items per part. */
export const GOETHE_COUNTS: Record<GoethePart, number> = { lesen: 6, hoeren: 5, schreiben: 5 };
export const GOETHE_PARTS: readonly GoethePart[] = ["lesen", "hoeren", "schreiben"];

const P: Record<Lang, { meaning: string; correct: string; read: string; heard: string; write: string; ok: string }> = {
  fa: { meaning: "معنی این جمله کدام است؟", correct: "کدام جمله درست است؟", read: "متن را بخوان و جواب بده.", heard: "چه شنیدی؟", write: "این جمله را به {L} بنویس:", ok: "آفرین!" },
  ps: { meaning: "د دې جملې مانا کومه ده؟", correct: "کومه جمله سمه ده؟", read: "متن ولوله او ځواب ورکړه.", heard: "څه دې واورېدل؟", write: "دا جمله په {L} ولیکه:", ok: "شاباس!" },
};

const levelName = (l: string) => l.trim().toUpperCase();
/** The levels this course has a practice exam for (German or Turkish levels A1 to C1 that exist in the course; none in other courses). */
export function goetheLevels(course: CourseOutline): GoetheLevel[] {
  if (!hasPracticeExams(course)) return [];
  const have = new Set(course.sections.map((s) => levelName(s.level)));
  return GOETHE_LEVELS.filter((l) => have.has(l));
}
/** The units (by index) of a level. */
export const levelUnits = (course: CourseOutline, level: string) =>
  course.sections.filter((s) => levelName(s.level) === levelName(level)).flatMap((s) => s.units);

/** The exam as a path item (not drawn on the path): its id is what the completed list and XP use. */
export function goetheItem(course: CourseOutline, level: string): PathItem | null {
  if (!hasPracticeExams(course) || !(GOETHE_LEVELS as readonly string[]).includes(levelName(level))) return null;
  const units = levelUnits(course, level);
  if (!units.length) return null;
  const last = units[units.length - 1];
  const section = Math.max(0, course.sections.findIndex((s) => s.units.includes(last)));
  return { kind: "exam", id: practiceExamId(level, course), unit: last, chapter: course.units[last].id, section, scope: "goethe", units };
}

function sample<T>(list: readonly T[], n: number, rand: () => number): T[] {
  const r = [...list];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r.slice(0, n);
}
/** Put the answer among the options at a random place. */
function placed(answer: string, wrong: string[], rand: () => number): { options: string[]; answer: number } {
  const at = Math.floor(rand() * (wrong.length + 1));
  const options = [...wrong.slice(0, at), answer, ...wrong.slice(at)];
  return { options, answer: at };
}
const others = (right: string, pool: string[], n: number, rand: () => number) => {
  const seen = new Set([plain(right)]);
  return sample(pool.filter((x) => { const k = plain(x); return !!k && !seen.has(k) && !!seen.add(k); }), n, rand);
};

export interface GoetheOpts { speech: boolean; rand: () => number }

/** The steps of a level's practice exam: each part opens with its title card, then its items. */
export function goetheExam(course: Course, level: string, o: GoetheOpts): Step[] {
  const units = levelUnits(course, level);
  if (!units.length) return [];
  const lang: Lang = course.lang ?? "fa";
  const name = (LANGUAGE_NAME[course.id] ?? LANGUAGE_NAME.de!)[lang];
  const t = { ...P[lang], write: P[lang].write.replace("{L}", name) }, rand = o.rand;
  const base = { success: t.ok };
  const unitIds = units.map((u) => course.units[u].id);
  const phrases: Phrase[] = units.flatMap((u) => course.units[u].lessons.flatMap((l) => (course.lessons[l] ? phrasesOf(course.lessons[l]) : [])))
    .filter((p) => !!p.meaning.trim() && oneSentence(p.text) && wordsOf(p.text).length >= 2);
  const meanings = phrases.map((p) => p.meaning);
  const more = unitIds.map((id) => course.more?.[id]).filter((m): m is NonNullable<typeof m> => !!m);
  const exams = units.flatMap((u) => unitExam(course, u).map((x) => x.q));
  const q = (part: GoethePart, question: Question): Step => ({ kind: "question", q: question, exam: true, part });

  // Lesen: questions on a short text first (one text, all its questions), then which sentence is right, then the
  // meaning of a German sentence; the unit exams' choice questions fill any gap.
  const lesen: Step[] = [];
  const texts = more.filter((m) => m.reading);
  const text = texts.length ? texts[Math.floor(rand() * texts.length)].reading! : null;
  if (text) for (const x of text.questions.slice(0, 4))
    lesen.push(q("lesen", { type: "mcq", prompt: x.prompt, intro: t.read, passage: text.passage, ...base, ...placed(x.options[x.answer], x.options.filter((_, i) => i !== x.answer), rand) }));
  const sentences = more.flatMap((m) => m.sentences ?? []);
  for (const s of sample(sentences, Math.max(0, GOETHE_COUNTS.lesen - lesen.length - 1), rand)) {
    const wrong = others(s.text, s.wrong, 3, rand);
    if (wrong.length >= 2) lesen.push(q("lesen", { type: "mcq", prompt: t.correct, ...base, ...placed(s.text, wrong, rand) }));
  }
  for (const p of sample(phrases.filter((x) => wordsOf(x.text).length >= 3), GOETHE_COUNTS.lesen - lesen.length, rand)) {
    const wrong = others(p.meaning, meanings, 2, rand);
    if (wrong.length === 2) lesen.push(q("lesen", { type: "mcq", prompt: t.meaning, quote: p.text, ...base, ...placed(p.meaning, wrong, rand) }));
  }
  for (const x of sample(exams.filter((e) => e.type === "mcq" && !e.speak), GOETHE_COUNTS.lesen - lesen.length, rand)) lesen.push(q("lesen", x));

  // Hören: the voice reads a sentence and the learner chooses what it means (nothing written on screen), then types
  // one or two sentences they hear. Only where the device can speak.
  const hoeren: Step[] = [];
  if (o.speech) {
    const heard = sample(phrases, GOETHE_COUNTS.hoeren, rand);
    const typed = Math.min(2, Math.max(0, heard.length - 3));
    heard.slice(0, heard.length - typed).forEach((p) => {
      const wrong = others(p.meaning, meanings, 2, rand);
      if (wrong.length === 2) hoeren.push(q("hoeren", { type: "mcq", prompt: t.heard, speak: p.text, ...base, ...placed(p.meaning, wrong, rand) }));
    });
    heard.slice(heard.length - typed).forEach((p, i) => hoeren.push({ kind: "listen", id: `${practiceExamId(level, course)}#listen${i}`, phrase: p }));
  }

  // Schreiben: write a sentence from its meaning, type the German word (the unit exams' typed answers), and build one
  // sentence from its words.
  const schreiben: Step[] = [];
  const withMeaning = sentences.filter((s) => !!s.meaning && wordsOf(s.text).length <= 10);
  for (const s of sample(withMeaning, 2, rand)) schreiben.push(q("schreiben", { type: "fill", prompt: t.write, quote: s.meaning!, answer: [s.text], sentence: true, ...base }));
  for (const x of sample(exams.filter((e) => e.type === "fill"), GOETHE_COUNTS.schreiben - schreiben.length - 1, rand)) schreiben.push(q("schreiben", x));
  const build = sample(phrases.filter((p) => { const n = wordsOf(p.text).length; return n >= 3 && n <= 9; }), 1, rand)[0];
  if (build) schreiben.push({ kind: "arrange", id: `${practiceExamId(level, course)}#build`, phrase: build, words: wordsOf(build.text), extra: [] });

  const parts: [GoethePart, Step[]][] = ([["lesen", lesen], ["hoeren", hoeren], ["schreiben", schreiben]] as [GoethePart, Step[]][]).filter(([, s]) => s.length);
  return parts.flatMap(([part, s], i): Step[] => [{ kind: "part", part, index: i + 1, count: parts.length }, ...s]);
}

/** Items that are answered (not the part cards). */
export const goetheItems = (steps: readonly Step[]) => steps.filter((s) => s.kind !== "part").length;
