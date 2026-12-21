import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CY, R, RN, morphAt, fadeAt, restFrame, topY, barPath, capPath, capPresence, travelAt, liftAt, bridgePath, CAP_HALF,
} from "./morph";
import { SnowFall, MAX } from "./snow";

const W = 370, H = 64;
const notchDepth = (x: number, f = restFrame(x)) => topY(x, W, f);

describe("tab bar morph", () => {
  it("rests exactly in the notch at both ends of a change, in either direction", () => {
    for (const [a, b] of [[42, 186], [328, 42], [114, 257]]) {
      const s = morphAt(a, b, 0), e = morphAt(a, b, 1);
      expect(s.lx).toBeCloseTo(a, 6); expect(s.ly).toBeCloseTo(CY, 6);
      expect(e).toEqual(restFrame(b));
      expect(barPath(W, H, e)).toBe(barPath(W, H, restFrame(b)));
    }
  });

  it("the notch at rest is the circle plus its gap, and the bar is flat away from it", () => {
    expect(notchDepth(186)).toBeCloseTo(CY + RN, 1);
    expect(notchDepth(186, restFrame(42))).toBe(0);
    // the circle never touches the notch's wall
    const f = restFrame(186);
    for (let dx = -R; dx <= R; dx++) expect(topY(186 + dx, W, f)).toBeGreaterThanOrEqual(CY + Math.sqrt(R * R - dx * dx) - 0.01);
  });

  it("flows: travels with a small overshoot, sinks then pops above its rest, all within the duration", () => {
    let over = 0, pop = 0, sink = 0;
    for (let i = 0; i <= 200; i++) { const u = i / 200; over = Math.max(over, travelAt(u)); pop = Math.min(pop, liftAt(u)); sink = Math.max(sink, liftAt(u)); }
    expect(over).toBeGreaterThan(1.005); expect(over).toBeLessThan(1.06);
    expect(pop).toBeLessThan(-2); expect(pop).toBeGreaterThan(-9);
    expect(sink).toBeGreaterThan(3);
    expect(travelAt(0.95)).toBeCloseTo(1, 2);
  });

  it("squashes and stretches while moving, keeps a gooey bridge early, and never produces NaN", () => {
    let maxSx = 1, bridged = false;
    for (let i = 0; i <= 60; i++) {
      const f = morphAt(42, 328, i / 60);
      for (const v of Object.values(f)) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
      maxSx = Math.max(maxSx, f.sx);
      if (f.tr > 0.5 && bridgePath([f.lx, f.ly], R, [f.tx, f.ty], f.tr)) bridged = true;
      expect(barPath(W, H, f)).not.toMatch(/NaN|Infinity/);
    }
    expect(maxSx).toBeGreaterThan(1.1);
    expect(bridged).toBe(true);
  });

  it("the old notch fills back in: halfway through, the old tab's notch is much shallower", () => {
    const f = morphAt(328, 42, 0.6);
    expect(topY(328, W, f)).toBeLessThan((CY + RN) * 0.3);
  });

  it("reduced motion is a quick fade with no travel", () => {
    expect(fadeAt(42, 186, 0.25).lx).toBe(42);
    expect(fadeAt(42, 186, 0.75).lx).toBe(186);
    expect(fadeAt(42, 186, 0.5).alpha).toBeCloseTo(0, 6);
    expect(fadeAt(42, 186, 1).alpha).toBe(1);
  });
});

describe("snow cap", () => {
  it("opens over an open notch and is whole elsewhere", () => {
    const gaps = [{ x: 186, o: 1 }];
    expect(capPresence(186, W, gaps)).toBe(0);
    expect(capPresence(186 + CAP_HALF + 2, W, gaps)).toBe(1);
    expect(capPresence(100, W, [{ x: 186, o: 0 }])).toBe(1);
    expect(capPath(W, restFrame(186), gaps)).not.toMatch(/NaN/);
  });
});

describe("snow falling into the notch", () => {
  const run = (seed: number) => {
    const s = new SnowFall(186, seed), f = restFrame(186);
    const top = (x: number) => topY(x, W, f) - 8, edge = (x: number) => topY(x, W, f);
    let h = 0, maxN = 0, minY = Infinity, startY = 0;
    const firstY: number[] = [];
    for (let i = 0; i < 200; i++) {
      const nh = Math.min(CAP_HALF, h + 2.5);
      s.breakOff(h, nh, top, edge); h = nh;
      if (i === 14) firstY.push(...s.ps.filter((p) => p.kind !== "puff").map((p) => p.y));
      s.step(1 / 60, 186, CY);
      maxN = Math.max(maxN, s.count);
      for (const p of s.ps) {
        if (p.kind === "puff") continue;
        minY = Math.min(minY, p.y);
        // never thrown off the bar: always within the notch's mouth, and inside the notch once below the edge
        expect(Math.abs(p.x - 186)).toBeLessThan(RN + 2);
        if (p.y > 1) expect(Math.hypot(p.x - 186, p.y - CY)).toBeLessThanOrEqual(RN + 0.01);
      }
      if (i === 30) startY = s.ps.filter((p) => p.kind !== "puff").reduce((a, p) => a + p.y, 0) / Math.max(1, s.count);
    }
    return { s, maxN, minY, startY, firstY };
  };

  it("breaks off the cap's rims, falls down into the hollow and is gone after a short life", () => {
    const { s, maxN, minY, startY, firstY } = run(3);
    expect(maxN).toBeGreaterThan(8);
    expect(maxN).toBeLessThanOrEqual(MAX);
    expect(minY).toBeGreaterThan(-16);                       // it starts in the cap, on the rim
    const avgFirst = firstY.reduce((a, y) => a + y, 0) / firstY.length;
    expect(startY).toBeGreaterThan(avgFirst + 10);           // and goes down into the notch
    expect(s.active).toBe(false);                            // 200 frames (3.3 s) later it has all melted
  });

  it("piles at the bottom of the notch before melting", () => {
    const s = new SnowFall(186, 9), f = restFrame(186);
    s.breakOff(16, CAP_HALF, (x) => topY(x, W, f) - 8, (x) => topY(x, W, f));
    for (let i = 0; i < 45; i++) s.step(1 / 60, 186, CY);
    const mid = Math.floor(s.pile.length / 2);
    expect(s.pile[mid]).toBeGreaterThan(0.5);
    const resting = s.ps.filter((p) => p.settled >= 0 && p.kind !== "puff");
    expect(resting.length).toBeGreaterThan(0);
    for (const p of resting) expect(p.y).toBeGreaterThan(CY + 10);
  });

  it("is repeatable for a seed", () => {
    expect(run(5).s.ps.length).toBe(run(5).s.ps.length);
  });
});

describe("tab bar wiring", () => {
  it("keeps the safe area and drops the old static cap strip on phones", () => {
    const polish = readFileSync(join(__dirname, "..", "polish.css"), "utf8");
    expect(polish).toMatch(/\.bottomnav \{[^}]*var\(--safe-bottom\)/);
    expect(polish).toContain(".shell.season-winter .bottomnav::before { display: none; }");
    expect(polish).not.toMatch(/env\(safe-area-inset/);
  });
});
