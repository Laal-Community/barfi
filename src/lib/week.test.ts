// Barfi's week runs Saturday → Friday (the Afghan week), in one shared helper.
import { describe, expect, it } from "vitest";
import { shiftDay, weekDays, weekEnd, weekIndex, weekStart, weekStartUtcMs, WEEK_START_DAY } from "./week";
import { weekStart as textWeekStart } from "./text";
import { satWeekStart, WEEK_START } from "./heatmap";
import { weekFromSaturday } from "../celebrate/sequence";
import { weeklyOf, weekXp } from "../store";
import { UI as UI_TEXT } from "../i18n/ui";
import { HEAT as HEATMAP_TEXT } from "../i18n/heatmap";
import { CELEBRATE_TEXT } from "../i18n/celebrate";

describe("the Saturday week", () => {
  it("starts on Saturday and ends on Friday", () => {
    expect(WEEK_START_DAY).toBe(6);
    // 19 Dec 2026 is a Saturday, 25 Dec a Friday, 26 Dec the next Saturday.
    for (const d of ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"]) expect(weekStart(d)).toBe("2026-12-19");
    expect(weekStart("2026-12-26")).toBe("2026-12-26");
    expect(weekEnd("2026-12-22")).toBe("2026-12-25");
    expect(weekDays("2026-12-22")).toEqual(["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"]);
    expect(weekIndex("2026-12-19")).toBe(0);
    expect(weekIndex("2026-12-25")).toBe(6);
  });

  it("crosses months, years and leap days", () => {
    expect(weekStart("2027-01-01")).toBe("2026-12-26");
    expect(weekStart("2024-03-01")).toBe("2024-02-24");
    expect(shiftDay("2024-02-28", 1)).toBe("2024-02-29");
  });

  it("is the one helper everyone uses", () => {
    for (const d of ["2026-12-20", "2026-12-25", "2026-12-26", "2027-03-21"]) {
      expect(textWeekStart(d)).toBe(weekStart(d));
      expect(satWeekStart(d)).toBe(weekStart(d));
      expect(weekFromSaturday(d)).toEqual(weekDays(d));
    }
    expect(WEEK_START).toBe(WEEK_START_DAY);
  });

  it("Friday is the last day of a week and Saturday the first of the next (weekly challenges and weekly XP)", () => {
    const history = { "2026-12-19": 10, "2026-12-25": 20, "2026-12-26": 7 };
    expect(weekXp({ history }, "2026-12-25")).toBe(30);
    expect(weekXp({ history }, "2026-12-26")).toBe(7);
    const weekly = { start: "2026-12-19", quests: ["w-x"], claimed: [], lessons: 3, correct: 0, perfect: 0, combo: 0 };
    expect(weeklyOf({ weekly }, "2026-12-25")).toBe(weekly);
    expect(weeklyOf({ weekly }, "2026-12-26").start).toBe("2026-12-26");
  });

  it("buckets admin charts by the Saturday (UTC day for server buckets)", () => {
    expect(new Date(weekStartUtcMs(Date.UTC(2026, 11, 25, 23))).toISOString().slice(0, 10)).toBe("2026-12-19");
    expect(new Date(weekStartUtcMs(Date.UTC(2026, 11, 26, 0, 1))).toISOString().slice(0, 10)).toBe("2026-12-26");
  });

  it("labels go Saturday → Friday in Dari and Pashto", () => {
    const satFirst = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
    expect(UI_TEXT.fa.weekdays).toEqual(satFirst);
    expect(UI_TEXT.ps.weekdays).toEqual(satFirst);
    expect(HEATMAP_TEXT.fa.weekdays).toEqual(satFirst);
    expect(HEATMAP_TEXT.fa.weekdayNames[0]).toBe("شنبه");
    expect(HEATMAP_TEXT.ps.weekdayNames[6]).toBe("جمعه");
    for (const t of Object.values(CELEBRATE_TEXT)) expect(t.weekdays).toHaveLength(7);
    expect(CELEBRATE_TEXT.fa.weekdays[0]).toBe("ش");
  });
});
