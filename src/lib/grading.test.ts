import { describe, expect, it } from "vitest";
import { grade, isCorrect, levenshtein, typoAllowance } from "./grading";
import type { Question } from "../content/schema";

const fill = (...answer: string[]): Question => ({ type: "fill", prompt: "?", answer });

describe("levenshtein", () => {
  it("counts edits", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
    expect(levenshtein("", "abc")).toBe(3);
    expect(levenshtein("same", "same")).toBe(0);
    expect(levenshtein("الگوریتم", "الگوریتن")).toBe(1);
  });
  it("stops early past the limit", () => {
    expect(levenshtein("abcdefgh", "zzzzzzzz", 2)).toBe(3);
  });
});

describe("typo tolerance", () => {
  it("allows one typo up to 6 letters and two after that", () => {
    expect(typoAllowance("brother")).toBe(2);
    expect(typoAllowance("horse")).toBe(1);
    expect(grade(fill("horse"), "hors")).toEqual({ correct: true, almost: true });
    expect(grade(fill("brother"), "brohter")).toEqual({ correct: true, almost: true });
    expect(grade(fill("algorithm"), "algoritm")).toEqual({ correct: true, almost: true });
    expect(grade(fill("horse"), "hrse!")).toEqual({ correct: false, almost: false });
    expect(grade(fill("homework"), "hmwrk")).toEqual({ correct: false, almost: false });
  });
  it("works on Persian and Pashto words", () => {
    expect(grade(fill("الگوریتم"), "الگوریتن").almost).toBe(true);
    expect(grade(fill("کلید"), "کلیت").almost).toBe(true);
  });
  it("is exact for short answers", () => {
    expect(isCorrect(fill("tea"), "tee")).toBe(false);
    expect(isCorrect(fill("if"), "of")).toBe(false);
  });
  it("is exact for numbers, code and acronyms", () => {
    expect(typoAllowance("42")).toBe(0);
    expect(isCorrect(fill("1024"), "1025")).toBe(false);
    expect(isCorrect(fill("O(V+E)"), "O(V+F)")).toBe(false);
    expect(isCorrect(fill("arr[0]"), "arr[1]")).toBe(false);
    expect(isCorrect(fill("LIFO"), "LIFA")).toBe(false);
    expect(isCorrect(fill("savings_total"), "savings_totl")).toBe(false);
  });
  it("still prefers an exact match", () => {
    expect(grade(fill("hors", "horse"), "horse")).toEqual({ correct: true, almost: false });
    expect(grade(fill("hello"), " Hello ")).toEqual({ correct: true, almost: false });
  });
  it("never applies to choice questions", () => {
    expect(grade({ type: "mcq", prompt: "?", options: ["a", "b"], answer: 1 }, "0")).toEqual({ correct: false, almost: false });
  });
});

describe("typed translations from a phone keyboard (barfi: «Proponents argue…» marked wrong)", () => {
  const A = "Proponents argue that the tax is fair.";
  // The "I can't listen now" write step: a plain fill question, not marked as a sentence.
  const plainFill = fill(A);
  const sentence: Question = { type: "fill", prompt: "?", answer: [A], sentence: true };
  const ok = [
    "Proponents argue that the tax is fair",            // no final full stop (the reported case)
    "Proponents argue that the tax is fair.",
    "proponents argue that the tax is fair",            // no autocapital
    "Proponents argue that the tax is fair ",           // predictive text's trailing space
    "  Proponents  argue that the tax is  fair  ",      // double spaces
    "Proponents\u00a0argue that the tax is fair",       // non-breaking space
    "Pro\u200bponents argue\u200d that the tax is fair\ufeff", // zero-width characters
    "Proponents argue that the tax is fair!",
    "Proponents, argue that the tax is fair;",
    "Ｐｒｏｐｏｎｅｎｔｓ argue that the tax is fair",       // full-width letters (NFKC)
  ];
  for (const v of ok) it(`accepts ${JSON.stringify(v)}`, () => {
    expect(grade(plainFill, v)).toEqual({ correct: true, almost: false });
    expect(grade(sentence, v)).toEqual({ correct: true, almost: false });
  });
  it("still accepts a small slip and still rejects a different sentence", () => {
    expect(grade(plainFill, "Proponents argue that the tax is fiar")).toEqual({ correct: true, almost: true });
    expect(isCorrect(plainFill, "Critics claim that it hurts the poor")).toBe(false);
    expect(isCorrect(plainFill, "")).toBe(false);
  });
  it("treats smart apostrophes and quotes like straight ones", () => {
    expect(isCorrect(fill("I don't know."), "I don’t know")).toBe(true);
    expect(isCorrect(fill("He said \"hi\"."), "He said “hi”")).toBe(true);
  });
  it("keeps listed alternate answers", () => {
    expect(isCorrect(fill("What are you doing?", "What're you doing?"), "what’re you doing")).toBe(true);
  });
  it("handles Dari text with Arabic letters, Persian digits and ZWNJ", () => {
    expect(isCorrect(fill("من کتاب می‌خوانم."), "من كتاب مي خوانم")).toBe(true);
    expect(isCorrect(fill("۱۲"), "12")).toBe(true);
  });
  it("keeps code, numbers and single words exact", () => {
    expect(isCorrect(fill("O(V+E)"), "O(V+E")).toBe(false);
    expect(isCorrect(fill("x.y"), "xy")).toBe(false);
    expect(isCorrect(fill("tea"), "tea.")).toBe(false);
  });
});
