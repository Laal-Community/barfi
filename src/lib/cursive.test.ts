// Cursive handwriting strokes: every letter draws, words join, and tracing a stroke as shown is accepted.
import { describe, expect, it } from "vitest";
import { CURSIVE_LETTERS, CURSIVE_LINES, cursiveStrokes, sampleSvg } from "./cursive";
import { checkStroke, wideViewOf } from "./trace";

const ABC = "abcdefghijklmnopqrstuvwxyz";

describe("cursive letters", () => {
  it("has every big and small letter", () => {
    expect([...CURSIVE_LETTERS].sort().join("")).toBe([...ABC.toUpperCase(), ...ABC].sort().join(""));
  });
  it("keeps every letter between the top line and the descender line", () => {
    for (const ch of CURSIVE_LETTERS) for (const s of cursiveStrokes(ch)) for (const [, y] of s) {
      expect(y, ch).toBeGreaterThanOrEqual(CURSIVE_LINES.top - 4);
      expect(y, ch).toBeLessThanOrEqual(CURSIVE_LINES.desc + 6);
    }
  });
  it("accepts a stroke traced the way it is shown, and not one traced backwards", () => {
    for (const ch of CURSIVE_LETTERS) for (const s of cursiveStrokes(ch)) {
      if (s.length === 1) continue;
      expect(checkStroke(s, s, 3).ok, ch).toBe(true);
      expect(checkStroke([...s].reverse(), s, 3).ok, `${ch} backwards`).toBe(false);
    }
  });
  it("adds dots and crosses after the letter", () => {
    expect(cursiveStrokes("i")).toHaveLength(2);
    expect(cursiveStrokes("i")[1]).toHaveLength(1);
    expect(cursiveStrokes("t")).toHaveLength(2);
  });
});

describe("cursive words", () => {
  it("joins small letters into one stroke", () => {
    expect(cursiveStrokes("cat")).toHaveLength(2); // the word, then the t's cross
    expect(cursiveStrokes("hello")).toHaveLength(1);
    expect(cursiveStrokes("you")).toHaveLength(1); // o ends high and u joins it from the middle line
  });
  it("runs a big letter that ends low into the next letter", () => {
    expect(cursiveStrokes("Ali")).toHaveLength(2); // A and l together, then the dot
  });
  it("is shown in a wide box with every line in view", () => {
    const v = wideViewOf(cursiveStrokes("Kabul"));
    expect(v.w).toBeGreaterThan(v.size);
    expect(v.y).toBeLessThanOrEqual(CURSIVE_LINES.top);
    expect(v.y + v.size).toBeGreaterThanOrEqual(CURSIVE_LINES.desc);
  });
  it("writes a short sentence word by word", () => {
    expect(cursiveStrokes("I can go")).toHaveLength(3);
    expect(cursiveStrokes("It is red").length).toBeGreaterThanOrEqual(5); // the words, then the dot of i and the cross of t
  });
  it("refuses what it cannot write", () => {
    expect(() => cursiveStrokes("Hi, you!")).toThrow();
    expect(() => cursiveStrokes("a much too long sentence")).toThrow();
    expect(() => cursiveStrokes("")).toThrow();
  });
});

describe("sampleSvg", () => {
  it("samples lines and curves into close points", () => {
    const pts = sampleSvg("M0 0 L10 0 C10 10 20 10 20 0");
    expect(pts[0]).toEqual([0, 0]);
    expect(pts.at(-1)).toEqual([20, 0]);
    for (let i = 1; i < pts.length; i++) expect(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])).toBeLessThan(4);
  });
});
