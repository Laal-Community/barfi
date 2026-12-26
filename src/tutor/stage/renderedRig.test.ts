import { describe, expect, it } from "vitest";
import { clipFor, frameAt, mouthDraw, spriteCell, NO_MOUTH } from "./renderedRig";

const meta = { shapes: ["PP", "FF", "DD", "aa", "E", "O"], visemes: { sil: null, PP: "PP", FF: "FF", TH: "DD", DD: "DD", kk: "DD", CH: "FF", SS: "FF", nn: "DD", RR: "DD", aa: "aa", E: "E", I: "E", O: "O", U: "O" } } as const;

describe("renderedRig", () => {
  it("picks the clip by state, talking only while the voice talks", () => {
    expect(clipFor("speaking", true)).toBe("talking");
    expect(clipFor("speaking", false)).toBe("idle");
    expect(clipFor("listening", false)).toBe("listening");
    expect(clipFor("thinking", true)).toBe("thinking");
    expect(clipFor("idle", true)).toBe("idle");
  });
  it("maps media time to the loop frame", () => {
    expect(frameAt(0, 24, 74)).toBe(0);
    expect(frameAt(1, 24, 74)).toBe(24);
    expect(frameAt(74 / 24, 24, 74)).toBe(0);
    expect(frameAt(NaN, 24, 74)).toBe(0);
  });
  it("draws no sprite at rest and the heaviest shapes while talking", () => {
    expect(mouthDraw({ sil: 1 }, meta as never)).toEqual(NO_MOUTH);
    expect(mouthDraw(null, meta as never)).toEqual(NO_MOUTH);
    const d = mouthDraw({ aa: 0.7, O: 0.3 }, meta as never);
    expect(d.a).toBe(3); expect(d.b).toBe(5); expect(d.alphaA).toBe(1); expect(d.alphaB).toBeCloseTo(0.3);
    // visemes that share a shape add up
    const e = mouthDraw({ SS: 0.3, CH: 0.3, aa: 0.4 }, meta as never);
    expect(e.a).toBe(1);
    // "sil" fades the sprites out toward his resting smile
    expect(mouthDraw({ aa: 0.5, sil: 0.5 }, meta as never).alphaA).toBeCloseTo(0.5);
  });
  it("finds a frame's cell in the sheet", () => {
    expect(spriteCell(0, { w: 100, h: 60, cols: 10 })).toEqual([0, 0]);
    expect(spriteCell(23, { w: 100, h: 60, cols: 10 })).toEqual([300, 120]);
  });
});
