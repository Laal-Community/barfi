import { afterEach, describe, expect, it } from "vitest";
import { clearResume, loadResume, saveResume, RESUME_HOURS } from "./resume";

const steps = [{ kind: "tryit", html: "a" }, { kind: "tryit", html: "b" }, { kind: "tryit", html: "c" }] as never;
const base = { itemId: "l1", course: "en", lang: "fa", pos: 1, steps, stats: { answered: 1 }, sessionId: "s1" };
afterEach(() => clearResume());

describe("resume a lesson left half way", () => {
  it("gives back the same lesson from the same card", () => {
    saveResume(base, 1000);
    const r = loadResume("l1", "en", "fa", 2000)!;
    expect(r.pos).toBe(1); expect(r.steps.length).toBe(3); expect(r.sessionId).toBe("s1");
  });
  it("only for the same lesson, course and language", () => {
    saveResume(base, 1000);
    expect(loadResume("l2", "en", "fa", 2000)).toBeNull();
    expect(loadResume("l1", "de", "fa", 2000)).toBeNull();
    expect(loadResume("l1", "en", "ps", 2000)).toBeNull();
  });
  it("forgets it after RESUME_HOURS, and never resumes on the first card or past the end", () => {
    saveResume(base, 0);
    expect(loadResume("l1", "en", "fa", RESUME_HOURS * 3600_000 + 1)).toBeNull();
    saveResume({ ...base, pos: 0 }, 0);
    expect(loadResume("l1", "en", "fa", 1)).toBeNull();
    saveResume({ ...base, pos: 3 }, 0);
    expect(loadResume("l1", "en", "fa", 1)).toBeNull();
  });
  it("clearResume forgets it", () => {
    saveResume(base, 0); clearResume();
    expect(loadResume("l1", "en", "fa", 1)).toBeNull();
  });
});
