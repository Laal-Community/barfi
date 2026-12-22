import { describe, expect, it } from "vitest";
import { footprints, kabulHour, lanternLook, peakFor, PEAKS, phaseAt, skyAt, snowFor } from "./sky";
import { pickActive } from "./budget";
import { nodAngle, NOD_SECONDS } from "./nod";
import { hopAt, HOP_SECONDS } from "./trailScene";
import { VISUAL, peakName } from "../i18n/visual";
import { CAST } from "../components/CastMoment";
import { modelName } from "./support";

describe("Kabul sky", () => {
  it("reads Kabul time (UTC+4:30) from a UTC instant", () => {
    expect(kabulHour(Date.UTC(2026, 11, 22, 0, 0))).toBeCloseTo(4.5);
    expect(kabulHour(Date.UTC(2026, 11, 22, 20, 0))).toBeCloseTo(0.5);
    expect(kabulHour(Date.UTC(2026, 11, 22, 7, 30))).toBeCloseTo(12);
  });
  it("has dawn, day, sunset and night at the right Kabul hours", () => {
    expect(phaseAt(6)).toBe("dawn");
    expect(phaseAt(12)).toBe("day");
    expect(phaseAt(17)).toBe("sunset");
    expect(phaseAt(22)).toBe("night");
    expect(phaseAt(3)).toBe("night");
  });
  it("shows stars at night only, and the sun is up by day", () => {
    expect(skyAt(23).stars).toBeGreaterThan(0.9);
    expect(skyAt(12).stars).toBe(0);
    expect(skyAt(12).sun).toBeGreaterThan(0.9);
    expect(skyAt(2).sun).toBeLessThan(0);
  });
  it("changes smoothly (no jump bigger than a small step between minutes)", () => {
    for (let m = 0; m < 24 * 60; m++) {
      const a = skyAt(m / 60), b = skyAt((m + 1) / 60);
      for (let k = 0; k < 3; k++) expect(Math.abs(a.top[k] - b.top[k])).toBeLessThan(0.06);
    }
  });
});

describe("streak scenery", () => {
  it("snows more as the streak grows, and half as much on a cheap phone at most", () => {
    const counts = [0, 1, 7, 30, 100, 365, 2000].map((d) => snowFor(d).flakes);
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]);
    expect(snowFor(365).flakes).toBeGreaterThan(snowFor(0).flakes * 5);
    expect(snowFor(365, true).flakes).toBeLessThanOrEqual(160);
  });
  it("keeps the lantern dark at 0 and brighter with the streak", () => {
    expect(lanternLook(0).lit).toBe(false);
    expect(lanternLook(1).lit).toBe(true);
    expect(lanternLook(30).glow).toBeGreaterThan(lanternLook(3).glow);
    expect(lanternLook(400).glow).toBeLessThanOrEqual(1);
    expect(lanternLook(10, false).glow).toBeLessThan(lanternLook(10, true).glow);
  });
});

describe("mountain trail", () => {
  it("names a peak for every section in Dari and Pashto", () => {
    for (const p of PEAKS) { expect(p.fa).toBeTruthy(); expect(p.ps).toBeTruthy(); }
    expect(peakFor(0)).toBe(PEAKS[0]);
    expect(peakFor(PEAKS.length)).toBe(PEAKS[0]);
    expect(peakName(4, "ps")).toBe(PEAKS[4].ps);
  });
  it("leaves footprints along a finished stretch, clear of both nodes", () => {
    const a = { x: 100, y: 0 }, b = { x: 170, y: 110 };
    const f = footprints(a, b);
    expect(f.length).toBeGreaterThan(2);
    for (const p of f) {
      expect(Math.hypot(p.x - a.x, p.y - a.y)).toBeGreaterThan(25);
      expect(Math.hypot(p.x - b.x, p.y - b.y)).toBeGreaterThan(25);
    }
    expect(f.map((p) => p.left)).toEqual(f.map((_, i) => i % 2 === 0));
  });
  it("hops Barfi over from the side and lands him on his spot", () => {
    expect(hopAt(0, 1).x).toBeCloseTo(0.9);
    expect(hopAt(HOP_SECONDS, 1)).toEqual({ x: 0, y: expect.closeTo(0, 5) });
    expect(hopAt(HOP_SECONDS / 2, -1).y).toBeGreaterThan(0.3);
  });
});

describe("one moving scene at a time", () => {
  it("animates only the scene most on screen, weighted by priority", () => {
    expect(pickActive([])).toBeNull();
    expect(pickActive([{ id: 1, visibleArea: 0, priority: 1, animated: true }])).toBeNull();
    expect(pickActive([{ id: 1, visibleArea: 5000, priority: 1, animated: true }, { id: 2, visibleArea: 4000, priority: 3, animated: true }])).toBe(2);
    expect(pickActive([{ id: 1, visibleArea: 50000, priority: 1, animated: true }, { id: 2, visibleArea: 4000, priority: 3, animated: true }])).toBe(1);
    expect(pickActive([{ id: 1, visibleArea: 50000, priority: 1, animated: false }, { id: 2, visibleArea: 10, priority: 1, animated: true }])).toBe(2);
    expect(pickActive([{ id: 3, visibleArea: 100, priority: 1, animated: true }, { id: 2, visibleArea: 100, priority: 1, animated: true }])).toBe(2);
  });
});

describe("a right answer's nod", () => {
  it("dips the head a little and comes back still", () => {
    expect(nodAngle(0)).toBe(0);
    expect(nodAngle(NOD_SECONDS)).toBe(0);
    let max = 0;
    for (let t = 0; t < NOD_SECONDS; t += 0.01) max = Math.max(max, nodAngle(t));
    expect(max).toBeGreaterThan(0.1);
    expect(max).toBeLessThan(0.3);
  });
});

describe("new strings and cast", () => {
  it("has every new string in Dari and Pashto", () => {
    expect(Object.keys(VISUAL.ps).sort()).toEqual(Object.keys(VISUAL.fa).sort());
    for (const v of Object.values(VISUAL.ps)) expect(String(v).trim()).not.toBe("");
  });
  it("puts a real 3D friend on every quiet screen", () => {
    for (const c of Object.values(CAST)) expect(["barfi", "saad", "gulnaz", "zaid", "aida"]).toContain(modelName(c.who));
  });
});
