// True/false answers must not be predictable by position (owner report 2026-12-21: "The first one is always false
// and the second one is always true"). Content is authored with a false statement, then its true correction; every
// session now asks its questions in its own order (lib/questionOrder).
import { beforeAll, describe, expect, it } from "vitest";
import { loadCourse, type Course } from "../content";
import type { Question } from "../content/schema";
import type { Step } from "../exercises/common";
import { lessonExercises, unitExam } from "./curve";
import { pathItems } from "./path";
import { orderQuestions, seededRandom } from "./questionOrder";

const tf = (answer: boolean, prompt: string): Question => ({ type: "tf", prompt, answer, success: "", retry: "" }) as Question;
const mcq = (prompt: string): Question => ({ type: "mcq", prompt, options: ["a", "b"], answer: 0, success: "", retry: "" }) as Question;
const q = (question: Question, id: string): Step => ({ kind: "question", q: question, id });
/** The answers of the true/false questions in the order a session asks them. */
const tfAnswers = (steps: readonly Step[]) => steps.flatMap((s) => (s.kind === "question" && s.q.type === "tf" ? [s.q.answer as boolean] : []));
const ids = (steps: readonly Step[]) => steps.map((s) => (s.kind === "question" ? s.id : s.kind));

// The shape most lessons have: challenge, two choices, the false statement, its true correction, a fill.
const lesson: Step[] = [
  { kind: "intro", lesson: {} as never },
  q(mcq("challenge"), "l#c"),
  { kind: "pairs", id: "l#pairs", pairs: [] },
  q(mcq("m1"), "l#0"),
  q(mcq("m2"), "l#1"),
  q(tf(false, "«Today is Friday.» = see you tomorrow"), "l#2"),
  { kind: "listen", id: "l#listen", phrase: { text: "hi", meaning: "" } as never },
  q(tf(true, "«See you tomorrow.» = see you tomorrow"), "l#3"),
  q(mcq("m3"), "l#4"),
];

describe("question order per session", () => {
  it("moves only questions, into question slots; asks the same questions with the same ids", () => {
    const out = orderQuestions(lesson, seededRandom("session-1"));
    expect(out).toHaveLength(lesson.length);
    lesson.forEach((s, i) => { if (s.kind !== "question") expect(out[i]).toBe(s); else expect(out[i].kind).toBe("question"); });
    expect([...ids(out)].sort()).toEqual([...ids(lesson)].sort());
    for (const s of out) if (s.kind === "question") expect(s).toBe(lesson.find((x) => x.kind === "question" && x.id === s.id));
  });

  it("is the same for one session and different across sessions (not deterministic)", () => {
    expect(ids(orderQuestions(lesson, seededRandom("a")))).toEqual(ids(orderQuestions(lesson, seededRandom("a"))));
    const orders = new Set(Array.from({ length: 50 }, (_, i) => ids(orderQuestions(lesson, seededRandom(`s${i}`))).join()));
    expect(orders.size).toBeGreaterThan(10);
  });

  it("over many seeded sessions the first and second true/false answers are each about 50/50", () => {
    const N = 4000, trueAt = [0, 0];
    const patterns = new Set<string>();
    for (let i = 0; i < N; i++) {
      const a = tfAnswers(orderQuestions(lesson, seededRandom(i)));
      a.forEach((v, k) => { if (v) trueAt[k]++; });
      patterns.add(a.join());
    }
    expect(patterns).toEqual(new Set(["false,true", "true,false"]));
    for (const n of trueAt) { expect(n / N).toBeGreaterThan(0.45); expect(n / N).toBeLessThan(0.55); }
  });

  it("keeps a statement and its correction out of neighbouring steps when it can", () => {
    let together = 0;
    for (let i = 0; i < 1000; i++) {
      const out = orderQuestions(lesson, seededRandom(i));
      out.forEach((s, k) => { if (k && s.kind === "question" && s.q.type === "tf" && out[k - 1].kind === "question" && (out[k - 1] as { q: Question }).q.type === "tf") together++; });
    }
    expect(together).toBe(0);
  });

  it("keeps word questions before sentence questions where the curve put them, and reading questions in place", () => {
    const sentence = (p: string, id: string) => q(mcq(`«${p} is a long English sentence here»`), id);
    const reading = { kind: "question", q: { ...mcq("about the text"), passage: ["A short text."] }, id: "r" } as Step;
    const steps: Step[] = [q(mcq("«cat»"), "w1"), q(tf(false, "«dog» = cat"), "w2"), sentence("This", "s1"), sentence("That", "s2"), reading];
    for (let i = 0; i < 200; i++) {
      const out = ids(orderQuestions(steps, seededRandom(i)));
      expect(new Set(out.slice(0, 2))).toEqual(new Set(["w1", "w2"]));
      expect(new Set(out.slice(2, 4))).toEqual(new Set(["s1", "s2"]));
      expect(out[4]).toBe("r");
    }
  });
});

// The real courses: lessons and unit exams, as Session builds them, over many sessions.
describe("true/false positions across the real courses", () => {
  const courses: Course[] = [];
  beforeAll(async () => { for (const id of ["en", "code", "de", "tr"] as const) courses.push(await loadCourse(id, "fa")); });
  const SEEDS = 40;

  function runs() {
    const all: { key: string; authored: Step[] }[] = [];
    for (const c of courses) {
      for (const it of pathItems(c)) {
        if (it.kind === "lesson") all.push({ key: it.id, authored: lessonExercises(c, it.id, it.unit, it.index, { speech: true, speaking: true }) });
      }
      c.units.forEach((_, u) => all.push({ key: `exam-${u}`, authored: unitExam(c, u).map(({ q: question, id }) => ({ kind: "question", q: question, id, exam: true }) as Step) }));
    }
    return all;
  }

  it("the correct answer by true/false position is roughly 50/50, and no mixed lesson has a fixed pattern", () => {
    const counts = [{ t: 0, n: 0 }, { t: 0, n: 0 }];
    let mixed = 0, fixed = 0, before = { t: 0, n: 0 };
    for (const { authored } of runs()) {
      const a0 = tfAnswers(authored);
      if (a0.length < 2) continue;
      // How it was: the first item of a mixed lesson (one false, one true) was the false one.
      if (a0.includes(true) && a0.includes(false)) {
        mixed++;
        before = { t: before.t + (a0[0] ? 1 : 0), n: before.n + 1 };
        const seen = new Set<string>();
        for (let i = 0; i < SEEDS; i++) {
          const a = tfAnswers(orderQuestions(authored, seededRandom(`${i}`)));
          expect([...a].sort()).toEqual([...a0].sort());
          seen.add(a.join());
          a.slice(0, 2).forEach((v, k) => { counts[k].n++; if (v) counts[k].t++; });
        }
        if (seen.size === 1) fixed++;
      }
    }
    expect(mixed).toBeGreaterThan(100);
    // Before: the first true/false item in mixed lessons was nearly always false.
    expect(before.t / before.n).toBeLessThan(0.4);
    // Now: about half and half at the first and second true/false position, and no mixed lesson keeps one order.
    for (const { t, n } of counts) { expect(t / n).toBeGreaterThan(0.4); expect(t / n).toBeLessThan(0.6); }
    expect(fixed).toBe(0);
  });
});
