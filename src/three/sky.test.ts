import { describe, expect, it } from "vitest";
import { lanternLook } from "./sky";
import { pickActive } from "./budget";
import { nodAngle, NOD_SECONDS } from "./nod";
import { VISUAL } from "../i18n/visual";
import { CAST } from "../components/CastMoment";
import { modelName } from "./support";

describe("streak scenery", () => {
  it("keeps the lantern dark at 0 and brighter with the streak", () => {
    expect(lanternLook(0).lit).toBe(false);
    expect(lanternLook(1).lit).toBe(true);
    expect(lanternLook(30).glow).toBeGreaterThan(lanternLook(3).glow);
    expect(lanternLook(400).glow).toBeLessThanOrEqual(1);
    expect(lanternLook(10, false).glow).toBeLessThan(lanternLook(10, true).glow);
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
