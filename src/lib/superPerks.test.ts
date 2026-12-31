import { describe, expect, it } from "vitest";
import { canJump, jumpsInWeek, weekStart, isSuperItem } from "./superPerks";
import { buyProblem } from "./shop";
import { themeUnlocked } from "./themes";

describe("Super perks", () => {
  it("weeks start on Saturday", () => {
    expect(weekStart("2027-01-02")).toBe("2027-01-02"); // Saturday
    expect(weekStart("2027-01-08")).toBe("2027-01-02"); // Friday
    expect(weekStart("2027-01-01")).toBe("2026-12-26"); // Friday before
  });
  it("free plan: one jump exam a week; Super: unlimited", () => {
    expect(canJump([], "2027-01-03", false)).toBe(true);
    expect(canJump(["2027-01-02"], "2027-01-05", false)).toBe(false);
    expect(canJump(["2027-01-02"], "2027-01-09", false)).toBe(true);
    expect(canJump(["2027-01-02", "2027-01-03"], "2027-01-04", true)).toBe(true);
    expect(jumpsInWeek(["2026-12-30", "2027-01-02"], "2027-01-03")).toBe(1);
  });
  it("Super looks: only Super can take them, free of gems", () => {
    const w = { gems: 0, freezes: 0, energyRefills: 0, owned: [] as string[] };
    expect(isSuperItem("outfit-scarf-super")).toBe(true);
    expect(buyProblem(w, "outfit-scarf-super")).toBe("super");
    expect(buyProblem({ ...w, super: true }, "outfit-scarf-super")).toBeNull();
    expect(buyProblem({ ...w, super: true }, "frame-super")).toBeNull();
    expect(themeUnlocked("super", 99, [], false)).toBe(false);
    expect(themeUnlocked("super", 1, [], true)).toBe(true);
  });
});
