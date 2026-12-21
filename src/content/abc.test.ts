// The A0 starter course, in two parts.
// 1. The alphabet: one letter per lesson, met big and small with one picture word, then only taps (2 choices, 3 at
//    most) and finger tracing whose help goes down from full help to none. Nothing to read, type or translate,
//    letters that look or sound alike kept apart until the end, and every step stays at letter level.
// 2. First words: small picture-word units (numbers, colours, family, animals, school things, body, food) with one
//    tiny fixed sentence pattern each, listening on every word, and a final A0 review. Still tier 0: nothing generated.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CourseSchema, LANGS, LessonSchema, UnitFileSchema, type Question } from "./schema";
import { loadCourse } from "./index";
import { lessonExercises, sizeOfStep, tierOf } from "../lib/curve";
import { STROKES } from "../lib/strokes";
import { BIG_CHOICE } from "../exercises/Question";

const root = join(__dirname, "../../content/courses/abc");
const read = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8"));
const meta = CourseSchema.parse(read(join(root, "course.json")));
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const lesson = (id: string, lang: string) => LessonSchema.parse(read(join(root, "lessons", id, `${lang}.json`)));
const unitFile = (id: string, lang: string) => UnitFileSchema.parse(read(join(root, "units", id, `${lang}.json`)));
const ALPHABET_UNITS = ["abc-1", "abc-2", "abc-3", "abc-4", "abc-5", "abc-6", "abc-final"];
const WORD_UNITS = ["a0-numbers", "a0-colours", "a0-family", "a0-animals", "a0-school", "a0-body", "a0-food", "a0-final"];
const alphabetUnits = meta.units.filter((u) => ALPHABET_UNITS.includes(u.id));
const wordUnits = meta.units.filter((u) => WORD_UNITS.includes(u.id));
const letterUnits = alphabetUnits.filter((u) => u.id !== "abc-final");
const letterLessons = letterUnits.flatMap((u) => u.lessons.filter((l) => !l.endsWith("-play")));
const LOOK_ALIKE = ["bdpq", "BDPR", "mnhu", "MNW", "ijl", "EF"];
const words = (s: string) => s.trim().split(/\s+/).length;
const isTrace = (q: Question): q is Extract<Question, { type: "trace" }> => q.type === "trace";

describe("A0 starter: the alphabet", () => {
  it("is read aloud in English: six units of four or five letters and a final unit over the whole alphabet, then the first words", () => {
    expect(meta.speech).toBe("en-US");
    expect(meta.units.map((u) => u.id)).toEqual([...ALPHABET_UNITS, ...WORD_UNITS]);
    expect(meta.sections?.map((s) => s.level.fa)).toEqual(["A0", "A0"]);
    expect(meta.sections?.map((s) => s.units)).toEqual([ALPHABET_UNITS, WORD_UNITS]);
    for (const u of letterUnits) {
      const letters = u.lessons.filter((l) => !l.endsWith("-play"));
      expect(letters.length, u.id).toBeGreaterThanOrEqual(4);
      expect(letters.length, u.id).toBeLessThanOrEqual(5);
      expect(u.lessons.at(-1), u.id).toBe(`${u.id}-play`);
    }
    expect(letterLessons).toEqual(ABC.map((x) => `abc-${x.toLowerCase()}`));
  });

  for (const lang of LANGS) {
    it(`meets each letter once, big then small, with one picture word that starts with it (${lang})`, () => {
      for (const x of ABC) {
        const l = lesson(`abc-${x.toLowerCase()}`, lang);
        expect(l.sections.length, x).toBe(1);
        const m = l.sections[0].letter!;
        expect(m, x).toBeDefined();
        expect([m.upper, m.lower], x).toEqual([x, x.toLowerCase()]);
        expect(m.emoji, x).toMatch(/\p{Extended_Pictographic}/u);
        expect(words(m.word), x).toBe(1);
        if (x === "X") expect(m.word, x).toContain("x");
        else expect(m.word.startsWith(x.toLowerCase()), m.word).toBe(true);
        expect(words(l.sections[0].text), x).toBeLessThanOrEqual(8);
        expect(l.concept, x).toEqual([]); // no word lists, so no word-meaning match board
      }
    });

    it(`keeps every letter lesson short: meet, listen, trace, picture, small letter (${lang})`, () => {
      for (const id of letterLessons) {
        const l = lesson(id, lang), x = id.slice(4).toUpperCase(), p = l.practice;
        expect(1 + p.length, id).toBeGreaterThanOrEqual(5);
        expect(1 + p.length, id).toBeLessThanOrEqual(8);
        // the first exercise: hear the letter and tap it
        expect(p[0].type === "mcq" && p[0].speak === x && p[0].options[p[0].answer] === x, id).toBe(true);
        // big letter work comes before anything small
        const firstSmall = p.findIndex((q) => (isTrace(q) && q.letter === x.toLowerCase()) || (q.type === "mcq" && q.options.includes(x.toLowerCase())));
        const firstBigTrace = p.findIndex((q) => isTrace(q) && q.letter === x);
        expect(firstBigTrace, id).toBeGreaterThanOrEqual(0);
        expect(firstSmall, id).toBeGreaterThan(firstBigTrace);
        // a picture to tap: two pictures, no words
        const pic = p.find((q) => q.type === "mcq" && q.options.every((o) => /\p{Extended_Pictographic}/u.test(o)));
        expect(pic, id).toBeDefined();
      }
    });

    it(`asks nothing to read, type or translate: only taps on letters and pictures, and tracing (${lang})`, () => {
      const all: [string, Question][] = [];
      for (const u of alphabetUnits) {
        for (const id of u.lessons) lesson(id, lang).practice.forEach((q) => all.push([id, q]));
        unitFile(u.id, lang).exam.forEach((q) => all.push([`exam-${u.id}`, q]));
      }
      for (const [where, q] of all) {
        expect(["mcq", "trace"], where).toContain(q.type);
        expect(words(q.prompt), `${where}: ${q.prompt}`).toBeLessThanOrEqual(6);
        expect(q.prompt, where).toMatch(/\p{Extended_Pictographic}/u); // an icon next to every instruction
        expect(q.speak, `${where}: something to hear`).toBeTruthy();
        if (q.type === "mcq") {
          expect(q.options.length, where).toBeGreaterThanOrEqual(2);
          expect(q.options.length, where).toBeLessThanOrEqual(3);
          for (const o of q.options) expect(BIG_CHOICE.test(o), `${where}: ${o}`).toBe(true);
          expect(q.passage, where).toBeUndefined();
        }
      }
    });

    it(`starts with two choices and never offers look-alike letters together before the final unit (${lang})`, () => {
      alphabetUnits.forEach((u, ui) => {
        for (const id of u.lessons) for (const q of lesson(id, lang).practice) {
          if (q.type !== "mcq") continue;
          if (ui < 3) expect(q.options.length, id).toBe(2);
          if (u.id === "abc-final") continue;
          for (const g of LOOK_ALIKE) expect(q.options.filter((o) => g.includes(o)).length, `${id}: ${q.options}`).toBeLessThanOrEqual(1);
        }
      });
    });

    it(`traces every letter, big and small, at least three times with less help each time (${lang})`, () => {
      const order = alphabetUnits.flatMap((u) => u.lessons); // the order of the path
      const levels = new Map<string, number[]>();
      for (const id of order) for (const q of lesson(id, lang).practice) if (isTrace(q)) levels.set(q.letter, [...(levels.get(q.letter) ?? []), q.level]);
      for (const x of [...ABC, ...ABC.map((y) => y.toLowerCase())]) {
        const ls = levels.get(x) ?? [];
        expect(STROKES[x], x).toBeDefined();
        expect(ls.length, `${x}: ${ls}`).toBeGreaterThanOrEqual(3);
        expect(ls, x).toEqual([...ls].sort());
        expect(new Set(ls), x).toEqual(new Set([1, 2, 3]));
      }
      // in each letter lesson: full help, then some help, for the big and then the small letter
      for (const id of letterLessons) {
        const x = id.slice(4).toUpperCase();
        const t = lesson(id, lang).practice.filter(isTrace).map((q) => `${q.letter}${q.level}`);
        expect(t, id).toEqual([`${x}1`, `${x}2`, `${x.toLowerCase()}1`, `${x.toLowerCase()}2`]);
      }
    });

    it(`writes without help in each unit's play lesson and all through the final unit (${lang})`, () => {
      for (const u of letterUnits) {
        const traces = lesson(`${u.id}-play`, lang).practice.filter(isTrace);
        const letters = u.lessons.filter((l) => !l.endsWith("-play")).map((l) => l.slice(4).toUpperCase());
        expect(traces.map((q) => q.letter), u.id).toEqual(letters);
        for (const q of traces) expect(q.level, u.id).toBe(3);
      }
      const final = meta.units.find((u) => u.id === "abc-final")!;
      const traces = final.lessons.flatMap((id) => lesson(id, lang).practice.filter(isTrace));
      for (const q of traces) expect(q.level).toBe(3);
      expect(traces.map((q) => q.letter).sort().join("")).toBe(ABC.join("").toLowerCase());
    });

    it(`keeps reviews and exams short and gentle (${lang})`, () => {
      for (const u of alphabetUnits) {
        const f = unitFile(u.id, lang);
        expect(f.exam.length, u.id).toBeLessThanOrEqual(8);
        expect(f.review.order.length, u.id).toBeLessThanOrEqual(4);
        expect(ABC.join("")).toContain(f.review.order.join(""));
        for (const [letter, pic] of f.review.pairs) { expect(letter).toMatch(/^[A-Z]$/); expect(pic).toMatch(/\p{Extended_Pictographic}/u); }
      }
    });
  }

  it("stays at letter level on the difficulty curve: only taps and tracing, nothing derived or generated", async () => {
    for (const lang of LANGS) {
      const c = await loadCourse("en", lang);
      c.units.forEach((u, i) => {
        if (!ALPHABET_UNITS.includes(u.id) && !WORD_UNITS.includes(u.id)) return;
        expect(tierOf(c, i), u.id).toBe(0);
        if (!ALPHABET_UNITS.includes(u.id)) return;
        u.lessons.forEach((id, k) => {
          for (const o of [{ speech: true, speaking: true }, { speech: false, speaking: false }]) {
            const steps = lessonExercises(c, id, i, k, o);
            expect(steps.length, id).toBe(c.lessons[id].practice.length);
            for (const s of steps) {
              expect(s.kind, id).toBe("question");
              expect(sizeOfStep(s), id).toBe("word");
            }
          }
        });
      });
    }
  });
});

describe("A0 starter: first words", () => {
  it("has seven picture-word units of four lessons and a play lesson, and a final A0 review of five lessons", () => {
    for (const u of wordUnits) {
      if (u.id === "a0-final") expect(u.lessons, u.id).toEqual([1, 2, 3, 4, 5].map((n) => `a0-final-${n}`));
      else expect(u.lessons, u.id).toEqual([1, 2, 3, 4].map((n) => `${u.id}-${n}`).concat(`${u.id}-play`));
    }
  });

  for (const lang of LANGS) {
    it(`meets each word with a picture and its meaning, in tiny fixed sentences with no grammar (${lang})`, () => {
      for (const u of wordUnits) for (const id of u.lessons) {
        const l = lesson(id, lang);
        expect(l.concept.length, id).toBeGreaterThanOrEqual(2);
        expect(l.concept.length, id).toBeLessThanOrEqual(5);
        for (const c of l.concept) {
          expect(c.emoji, `${id}: ${c.term}`).toMatch(/\p{Extended_Pictographic}|\u20E3/u); // a picture or a number key
          expect(words(c.term), `${id}: ${c.term}`).toBeLessThanOrEqual(2);
        }
        expect(l.sections.length, id).toBe(1);
        expect(l.sections[0].steps, id).toBeUndefined();
        const phrases = l.sections[0].phrases ?? [];
        expect(phrases.length, id).toBeGreaterThanOrEqual(2);
        for (const p of phrases) expect(words(p.text), `${id}: ${p.text}`).toBeLessThanOrEqual(5);
      }
    });

    it(`keeps every word lesson to taps, true/false and one short word to type, with listening throughout (${lang})`, () => {
      for (const u of wordUnits) for (const id of u.lessons) {
        const l = lesson(id, lang);
        expect(l.challenge?.speak, `${id}: the challenge is heard`).toBeTruthy();
        expect(l.practice.length, id).toBeGreaterThanOrEqual(5);
        expect(l.practice.length, id).toBeLessThanOrEqual(8);
        expect(l.practice.filter((q) => !!q.speak).length, `${id}: listening`).toBeGreaterThanOrEqual(3);
        expect(l.practice.filter((q) => q.type === "fill").length, id).toBeLessThanOrEqual(1);
        for (const q of l.practice) {
          expect(["mcq", "tf", "fill"], id).toContain(q.type);
          expect(q.passage, id).toBeUndefined();
          expect(q.sentence, id).toBeUndefined();
          if (q.type === "mcq") expect(q.options.length, id).toBeLessThanOrEqual(3);
          if (q.type === "fill") for (const a of q.answer) expect(words(a), `${id}: ${a}`).toBe(1);
        }
      }
    });

    it(`ends each word unit with a short review: words to their pictures and a short exam (${lang})`, () => {
      for (const u of wordUnits) {
        const f = unitFile(u.id, lang);
        expect(f.exam.length, u.id).toBeLessThanOrEqual(8);
        expect(f.review.order.length, u.id).toBeLessThanOrEqual(5);
        for (const [word, pic] of f.review.pairs) { expect(word).toMatch(/^[A-Z][a-z]+$/); expect(pic).toMatch(/\p{Extended_Pictographic}|^\d+$/u); }
        for (const q of f.exam) expect(["mcq", "tf", "fill"], u.id).toContain(q.type);
      }
    });
  }

  it("stays at word level on the difficulty curve: tier 0, the lesson's own questions and nothing generated", async () => {
    for (const lang of LANGS) {
      const c = await loadCourse("en", lang);
      c.units.forEach((u, i) => {
        if (!WORD_UNITS.includes(u.id)) return;
        expect(tierOf(c, i), u.id).toBe(0);
        u.lessons.forEach((id, k) => {
          const steps = lessonExercises(c, id, i, k, { speech: true, speaking: true });
          const own = steps.filter((s) => s.kind === "question");
          expect(own.length, id).toBe(c.lessons[id].practice.length + 1); // the challenge and every practice question
          for (const s of steps) expect(["question", "pairs", "arrange", "listen", "speak"], id).toContain(s.kind);
          for (const s of steps) if ("id" in s && typeof s.id === "string") expect(s.id.includes("~"), id).toBe(false);
        });
      });
    }
  });
});
