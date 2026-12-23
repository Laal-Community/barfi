// German nouns: der/die/das colours with their marker letters, plurals («der Tisch, die Tische») and the
// "Which article?" drill mixed into German lessons.
import { beforeAll, describe, expect, it } from "vitest";
import { loadCourse, type Course } from "../content";
import { LANGS } from "../content/schema";
import {
  ARTICLES, MARK, articleQuestions, colourRuns, conceptGender, drillNouns, isArticleQuestion, isGermanCourse, nounIndex,
  parseNounTerm, termRuns, withPlural,
} from "./german";
import { lessonExercises, tierOf } from "./curve";
import { unitQuestions } from "./mistakes";
import { isCorrect } from "./grading";
import { buildPractice } from "./practice";

describe("reading a noun", () => {
  it("finds the article and the noun, with or without adjectives", () => {
    expect(parseNounTerm("der Tisch")).toEqual({ article: "der", noun: "Tisch", adjectives: [] });
    expect(parseNounTerm("die künstliche Intelligenz")).toEqual({ article: "die", noun: "Intelligenz", adjectives: ["künstliche"] });
    expect(parseNounTerm("das Mädchen")?.noun).toBe("Mädchen");
    expect(parseNounTerm("Die Ärztin")?.article).toBe("die");
  });
  it("leaves out what is not a noun", () => {
    for (const t of ["Das passt mir nicht.", "der", "gehen", "die schöne", "der Tisch ist", "Hallo"]) expect(parseNounTerm(t), t).toBeNull();
  });
  it("gives each article its gender, and plurals «pl»", () => {
    expect(conceptGender({ term: "der Tisch" })).toBe("m");
    expect(conceptGender({ term: "die Tür" })).toBe("f");
    expect(conceptGender({ term: "das Buch" })).toBe("n");
    expect(conceptGender({ term: "die Bücher", pluralOnly: true })).toBe("pl");
    expect(conceptGender({ term: "A – Apfel", article: "der" })).toBe("m");
    expect(conceptGender({ term: "Hallo" })).toBeNull();
  });
  it("marks each colour with the article's last letter, so colour is never the only sign", () => {
    expect(MARK).toEqual({ m: "r", f: "e", n: "s", pl: "e" });
  });
  it("shows the plural after the singular, or the singular alone", () => {
    expect(withPlural({ term: "der Tisch", plural: "die Tische" })).toBe("der Tisch, die Tische");
    expect(withPlural({ term: "die Milch" })).toBe("die Milch");
  });
});

describe("colouring a sentence", () => {
  const nouns = new Map([["Tisch", "m"], ["Frau", "f"], ["Buch", "n"], ["Bücher", "pl"], ["Essen", "n"]] as const);
  it("colours a noun together with its own article", () => {
    expect(colourRuns("Der Tisch ist neu.", nouns)).toEqual([{ text: "Der Tisch", gender: "m" }, { text: " ist neu." }]);
    expect(colourRuns("Ich lese das Buch.", nouns)).toEqual([{ text: "Ich lese " }, { text: "das Buch", gender: "n" }, { text: "." }]);
    expect(colourRuns("Die Bücher sind hier.", nouns)).toEqual([{ text: "Die Bücher", gender: "pl" }, { text: " sind hier." }]);
  });
  it("colours by the noun's gender, never by a case form of the article", () => {
    // «mit der Frau»: der is the dative of die; the noun is coloured as die and «der» stays plain.
    expect(colourRuns("Ich gehe mit der Frau.", nouns)).toEqual([{ text: "Ich gehe mit der " }, { text: "Frau", gender: "f" }, { text: "." }]);
    expect(colourRuns("Er sieht den Tisch", nouns)).toEqual([{ text: "Er sieht den " }, { text: "Tisch", gender: "m" }]);
  });
  it("never colours the first word (a verb spelt like a noun) or words the course does not teach", () => {
    expect(colourRuns("Essen Sie gern?", nouns)).toEqual([{ text: "Essen Sie gern?" }]);
    expect(colourRuns("Das Auto ist rot.", nouns)).toEqual([{ text: "Das Auto ist rot." }]);
  });
  it("keeps every character, in order", () => {
    for (const s of ["«Der Tisch», sagt die Frau!", "  Ein Buch  und die Bücher. ", "Hallo"]) expect(colourRuns(s, nouns).map((r) => r.text).join("")).toBe(s);
  });
  it("colours the three article buttons of the drill, and nothing outside German", () => {
    for (const a of ARTICLES) expect(colourRuns(a, null)[0].gender).toBe(({ der: "m", die: "f", das: "n" } as const)[a]);
    expect(colourRuns("Der Tisch", null)).toEqual([{ text: "Der Tisch" }]);
    expect(termRuns({ term: "der Tisch" })).toEqual([{ text: "der Tisch", gender: "m" }]);
  });
});

describe("the German course's nouns", () => {
  let fa: Course, ps: Course;
  beforeAll(async () => { fa = await loadCourse("de", "fa"); ps = await loadCourse("de", "ps"); });
  it("is a German course; English and programming are not", async () => {
    expect(isGermanCourse(fa)).toBe(true);
    expect(isGermanCourse(await loadCourse("en", "fa"))).toBe(false);
    expect(isGermanCourse(await loadCourse("code", "fa"))).toBe(false);
  });
  it("gives nouns their plural «die …» from scripts/de_plurals.py, the same in Dari and Pashto", () => {
    const all = Object.entries(fa.lessons).flatMap(([id, l]) => l.concept.map((c, i) => ({ id, c, ps: ps.lessons[id].concept[i] })));
    const withPl = all.filter((x) => x.c.plural);
    expect(withPl.length).toBeGreaterThan(150);
    for (const { id, c, ps: p } of withPl) {
      expect(c.plural, `${id}: ${c.term}`).toMatch(/^die /);
      // «ein Apfel», «einen Bruder»: ein does not tell der from das, so only der/die/das nouns are coloured.
      if (!/^ein/i.test(c.term)) expect(conceptGender(c), `${id}: ${c.term}`).not.toBeNull();
      expect(p.plural, id).toBe(c.plural);
    }
    expect(all.find((x) => x.c.term === "das Tier")?.c.plural).toBe("die Tiere");
  });
  it("knows every taught noun and its plural in sentences", () => {
    const n = nounIndex(fa);
    expect(n.get("Tier")).toBe("n");
    expect(n.get("Tiere")).toBe("pl");
    expect(n.get("Blume")).toBe("f");
    expect(nounIndex(fa)).toBe(n); // built once per course
  });

  it("mixes a «Which article?» drill into German lessons, right after the match board", () => {
    let lessons = 0, drills = 0;
    fa.units.forEach((u, unit) => u.lessons.forEach((l, k) => {
      const steps = lessonExercises(fa, l, unit, k, { speech: true, speaking: false });
      const art = steps.filter((s) => s.kind === "question" && isArticleQuestion(s.q));
      lessons++; drills += art.length;
      expect(art.length, l).toBeLessThanOrEqual(tierOf(fa, unit) <= 1 ? 2 : 1);
      expect(art.length, l).toBe(Math.min(drillNouns(fa.lessons[l]).length, tierOf(fa, unit) <= 1 ? 2 : 1));
    }));
    expect(drills).toBeGreaterThan(lessons / 3);
  });
  it("asks der, die, das in that order, with the right answer, the noun without its article, and the plural as praise", () => {
    for (const lang of LANGS) {
      const c = lang === "fa" ? fa : ps;
      for (const [id, l] of Object.entries(c.lessons)) for (const { id: qid, q } of articleQuestions(id, l, lang)) {
        expect(q.type).toBe("mcq");
        if (q.type !== "mcq") continue;
        expect(q.options).toEqual(["der", "die", "das"]);
        const concept = l.concept.find((x) => parseNounTerm(x.term)?.noun === q.quote)!;
        expect(concept, qid).toBeTruthy();
        expect(q.options[q.answer], qid).toBe(parseNounTerm(concept.term)!.article);
        expect(q.quote, qid).not.toMatch(/^(der|die|das) /i);
        expect(q.success).toBe(withPlural(concept));
        expect(q.prompt).toMatch(lang === "fa" ? /حرف تعریف/ : /آرټیکل/);
        expect(isCorrect(q, String(q.answer))).toBe(true);
        expect(qid.startsWith(`${id}#art-`)).toBe(true);
      }
    }
  });
  it("never drills a plural, or a noun whose adjective gives the article away", () => {
    for (const l of Object.values(fa.lessons)) for (const c of drillNouns(l)) {
      expect(c.pluralOnly, c.term).toBeFalsy();
      expect(parseNounTerm(c.term)!.adjectives, c.term).toEqual([]);
    }
  });
  it("brings a missed article back in reviews and practice (its question is in the unit's pool)", () => {
    const unit = fa.units.findIndex((u) => u.lessons.some((l) => articleQuestions(l, fa.lessons[l], "fa").length));
    const l = fa.units[unit].lessons.find((x) => articleQuestions(x, fa.lessons[x], "fa").length)!;
    const { id } = articleQuestions(l, fa.lessons[l], "fa")[0];
    expect(unitQuestions(fa, unit).has(id)).toBe(true);
    const due = buildPractice("mistakes", fa, { completed: [l], srs: {}, mistakes: [id] }, "2026-12-23");
    expect(due.some((s) => s.kind === "question" && s.id === id)).toBe(true);
  });
  it("adds no drill outside German", async () => {
    const en = await loadCourse("en", "fa");
    en.units.slice(0, 5).forEach((u, unit) => u.lessons.forEach((l, k) => {
      expect(lessonExercises(en, l, unit, k, { speech: true, speaking: false }).some((s) => s.kind === "question" && isArticleQuestion(s.q))).toBe(false);
    }));
  });
  it("shows German flashcards with their noun (for the colour and the plural)", () => {
    const done = Object.keys(fa.lessons).filter((id) => fa.lessons[id].concept.some((c) => c.plural)).slice(0, 3);
    const cards = buildPractice("flashcards", fa, { completed: done, srs: {}, mistakes: [] }, "2026-12-23");
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) if (c.kind === "flash") expect(c.concept?.term).toBe(c.front);
  });
});
