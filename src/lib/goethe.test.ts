// Goethe practice exams: one per German level, three parts (Lesen, Hören, Schreiben) built from the level's own
// material with the existing exercise types, timed, 60% to pass, XP like an exam, and nothing else disturbed
// (the path, placement, certificates, quests and stats).
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getOutline, loadCourse, type Course } from "../content";
import {
  GOETHE_COUNTS, GOETHE_LEVELS, GOETHE_MINUTES, GOETHE_PASS_PERCENT, goetheExam, goetheId, goetheItem, goetheItems, goetheLevels,
  isGoetheId, levelOfGoetheId, levelUnits,
} from "./goethe";
import { seededRandom } from "./questionOrder";
import { passPercentOf, sessionOutcome, startStats } from "./session";
import { PASS_PERCENT } from "../i18n/ui";
import { pathItems, doneChecker, findItem, FINAL_PREFIX } from "./path";
import { a0Items } from "../screens/Onboarding";
import { doneTracks } from "../share/milestones";
import { useStore } from "../store";
import { XP } from "./config";
import type { Step } from "../exercises/common";
import { germanStrings, GERMAN } from "../i18n/german";

const stats = (correct: number, answered: number) => ({ ...startStats(0), correct, answered, mistakes: answered - correct });

describe("Goethe practice exams", () => {
  let de: Course;
  beforeAll(async () => { de = await loadCourse("de", "fa"); });
  const exam = (level: string, seed = "s1", speech = true) => goetheExam(de, level, { speech, rand: seededRandom(seed) });

  it("has one exam for each level A1 to C1 (none for A0, none outside German)", async () => {
    expect(goetheLevels(de)).toEqual([...GOETHE_LEVELS]);
    expect(goetheLevels(getOutline("en", "fa"))).toEqual([]);
    expect(goetheItem(getOutline("en", "fa"), "A1")).toBeNull();
    expect(goetheItem(de, "A0")).toBeNull();
    expect(goetheId("B1")).toBe("goethe-b1");
    expect(isGoetheId("goethe-b1") && !isGoetheId("exam-de-a1-01")).toBe(true);
    expect(levelOfGoetheId("goethe-b1")).toBe("B1");
  });

  for (const level of GOETHE_LEVELS) it(`${level}: Lesen, Hören and Schreiben in that order, from the ${level} units only`, () => {
    const steps = exam(level);
    const parts = steps.filter((s): s is Extract<Step, { kind: "part" }> => s.kind === "part");
    expect(parts.map((p) => p.part)).toEqual(["lesen", "hoeren", "schreiben"]);
    expect(parts.map((p) => [p.index, p.count])).toEqual([[1, 3], [2, 3], [3, 3]]);
    expect(steps[0].kind).toBe("part");
    let part = "";
    for (const s of steps) {
      if (s.kind === "part") { part = s.part; continue; }
      if (s.kind === "question") {
        expect(s.exam, level).toBe(true); // never asked again at the end, like any exam
        expect(s.part).toBe(part);
        if (s.q.type === "mcq") {
          expect(s.q.answer).toBeLessThan(s.q.options.length);
          expect(new Set(s.q.options).size, JSON.stringify(s.q)).toBe(s.q.options.length);
        }
      } else expect(["listen", "arrange"]).toContain(s.kind);
    }
    const items = goetheItems(steps);
    expect(items).toBe(steps.length - 3);
    expect(items).toBeGreaterThanOrEqual(12);
    expect(items).toBeLessThanOrEqual(GOETHE_COUNTS.lesen + GOETHE_COUNTS.hoeren + GOETHE_COUNTS.schreiben);
    const inPart = (p: string) => { const out: Step[] = []; let cur = ""; for (const s of steps) { if (s.kind === "part") cur = s.part; else if (cur === p) out.push(s); } return out; };
    // Lesen: a short text with its questions.
    expect(inPart("lesen").some((s) => s.kind === "question" && !!s.q.passage), level).toBe(true);
    // Hören: the sentence is only heard: the screen shows no German.
    for (const s of inPart("hoeren")) if (s.kind === "question") { expect(s.q.speak).toBeTruthy(); expect(s.q.quote).toBeUndefined(); expect(s.q.prompt).not.toContain(s.q.speak!); }
    // Schreiben: typed answers.
    expect(inPart("schreiben").some((s) => s.kind === "question" && s.q.type === "fill"), level).toBe(true);
    // Only this level's material: every reading text comes from one of its units.
    const texts = levelUnits(de, level).map((u) => de.more?.[de.units[u].id]?.reading?.passage.join(" ")).filter(Boolean);
    for (const s of inPart("lesen")) if (s.kind === "question" && s.q.passage) expect(texts).toContain(s.q.passage.join(" "));
  });

  it("draws a fresh paper for each attempt, the same paper within one", () => {
    expect(JSON.stringify(exam("B1", "a"))).toBe(JSON.stringify(exam("B1", "a")));
    expect(JSON.stringify(exam("B1", "a"))).not.toBe(JSON.stringify(exam("B1", "b")));
  });

  it("leaves Hören out where the device cannot speak", () => {
    const steps = exam("A2", "x", false);
    expect(steps.filter((s) => s.kind === "part").map((s) => s.kind === "part" && s.part)).toEqual(["lesen", "schreiben"]);
    expect(steps.some((s) => s.kind === "listen" || (s.kind === "question" && s.part === "hoeren"))).toBe(false);
  });

  it("is timed, longer for higher levels", () => {
    const m = GOETHE_LEVELS.map((l) => GOETHE_MINUTES[l]);
    expect(m.every((x, i) => i === 0 || x >= m[i - 1])).toBe(true);
    expect(m[0]).toBeGreaterThanOrEqual(10);
  });

  it("passes at 60% like the Goethe-Zertifikat; every other exam keeps its pass mark", () => {
    const it = goetheItem(de, "A1")!;
    expect(GOETHE_PASS_PERCENT).toBe(60);
    expect(passPercentOf(it)).toBe(60);
    expect(sessionOutcome(it, stats(6, 10), { alreadyDone: false, unitLessons: [] }).passed).toBe(true);
    expect(sessionOutcome(it, stats(5, 10), { alreadyDone: false, unitLessons: [] }).passed).toBe(false);
    const unitExamItem = pathItems(de).find((x) => x.kind === "exam" && !x.scope)!;
    expect(passPercentOf(unitExamItem)).toBe(PASS_PERCENT);
    expect(sessionOutcome(unitExamItem, stats(6, 10), { alreadyDone: false, unitLessons: [] }).passed).toBe(PASS_PERCENT <= 60);
    // A practice exam marks nothing else as passed.
    expect(sessionOutcome(it, stats(10, 10), { alreadyDone: false, unitLessons: [] }).extra).toEqual([]);
  });

  it("is never on the path, and the path never finds it as one of its items", () => {
    const items = pathItems(de);
    expect(items.some((x) => isGoetheId(x.id))).toBe(false);
    expect(findItem(de, items, goetheId("A1"), () => false)).toBeNull();
  });

  it("says it is practice for the Goethe-Zertifikat, not the official exam, in Dari and Pashto", () => {
    for (const lang of ["fa", "ps"] as const) {
      const d = germanStrings(lang);
      expect(d.goetheSub).toContain("Goethe-Zertifikat");
      expect(d.goetheNotOfficial).toContain("Goethe-Zertifikat");
      expect(d.goetheNotOfficial).toMatch(lang === "fa" ? /رسمی نیست/ : /رسمي .*نه ده/);
      expect(d.goethePassMark("۶۰")).toContain("۶۰");
      expect(Object.keys(d.parts)).toEqual(["lesen", "hoeren", "schreiben"]);
    }
    expect(Object.keys(GERMAN.fa).sort()).toEqual(Object.keys(GERMAN.ps).sort());
  });
});

describe("Goethe practice exams and the rest of the app", () => {
  beforeEach(() => { useStore.getState().reset(); useStore.getState().setCourse("de"); });
  const run = (over: Partial<Parameters<ReturnType<typeof useStore.getState>["finishRun"]>[0]> = {}) => useStore.getState().finishRun({
    sessionId: `g-${Math.random()}`, kind: "exam", itemId: goetheId("A1"), course: "de", passed: true, correct: 13, answered: 16, mistakes: 3,
    maxCombo: 4, comboBonus: 0, unitComplete: false, ...over,
  });

  it("pays exam XP on the first pass and a replay's XP after, never a unit bonus", () => {
    const first = run();
    expect(first.rewards.base).toBe(XP.exam);
    expect(first.rewards.unit).toBe(0);
    expect(useStore.getState().completed).toContain("goethe-a1");
    const again = run();
    expect(again.rewards.total).toBe(XP.replay);
    expect(run({ passed: false }).rewards.total).toBe(0);
  });

  it("counts for today's lessons and correct answers (quests and stats)", () => {
    run();
    const d = useStore.getState().daily;
    expect(d.lessons).toBe(1);
    expect(d.correct).toBe(13);
    expect(useStore.getState().xp).toBeGreaterThan(0);
  });

  it("does not move placement, open the path or earn a certificate", () => {
    const o = getOutline("de", "fa");
    const items = pathItems(o);
    const ids = GOETHE_LEVELS.map(goetheId);
    expect(a0Items(o).every((id) => id.startsWith(FINAL_PREFIX))).toBe(true);
    expect(doneTracks(o, ids)).toEqual(doneTracks(o, []));
    const done = doneChecker(items, ids);
    expect(items.some((x) => done(x.id))).toBe(false);
  });
});
