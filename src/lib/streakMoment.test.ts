import { beforeEach, describe, expect, it } from "vitest";
import { streakFrom, streakMoment } from "./streakMoment";
import { useStore, type RunResult } from "../store";
import { today, addDays } from "./text";

describe("the daily streak moment", () => {
  const d = "2026-12-16";
  it("shows when the streak grows, once per day", () => {
    expect(streakMoment({ passed: true, streakBefore: 4, streakAfter: 5, streakMilestone: null }, "", d)).toBe("daily");
    expect(streakMoment({ passed: true, streakBefore: 4, streakAfter: 5, streakMilestone: null }, d, d)).toBeNull();
    expect(streakMoment({ passed: true, streakBefore: 4, streakAfter: 5, streakMilestone: null }, "2026-12-15", d)).toBe("daily");
  });
  it("catches up on a moment nobody saw yet when an earlier lesson today grew the streak", () => {
    expect(streakMoment({ passed: true, streakBefore: 6, streakAfter: 6, streakMilestone: null, extendedToday: true }, "2026-12-15", d)).toBe("daily");
    expect(streakMoment({ passed: true, streakBefore: 6, streakAfter: 6, streakMilestone: null, extendedToday: true }, d, d)).toBeNull();
    expect(streakMoment({ passed: true, streakBefore: 6, streakAfter: 6, streakMilestone: null, extendedToday: false }, "", d)).toBeNull();
    expect(streakMoment({ passed: false, streakBefore: 6, streakAfter: 6, streakMilestone: null, extendedToday: true }, "", d)).toBeNull();
    expect(streakFrom({ streakBefore: 6, streakAfter: 6 })).toBe(5);
    expect(streakFrom({ streakBefore: 4, streakAfter: 5 })).toBe(4);
  });
  it("gives way to the milestone celebration on milestone days, and never shows for no growth or a failed run", () => {
    expect(streakMoment({ passed: true, streakBefore: 6, streakAfter: 7, streakMilestone: 7 }, "", d)).toBe("milestone");
    expect(streakMoment({ passed: true, streakBefore: 5, streakAfter: 5, streakMilestone: null }, "", d)).toBeNull();
    expect(streakMoment({ passed: false, streakBefore: 4, streakAfter: 5, streakMilestone: null }, "", d)).toBeNull();
  });

  describe("in the store (works offline: only local progress)", () => {
    beforeEach(() => { localStorage.clear(); useStore.getState().reset(); useStore.setState({ sessions: [], pendingRuns: [], streakShown: "", profile: { name: "T", level: null, reason: null, goal: 1 } }); });
    const run = (p: Partial<RunResult> = {}): RunResult => ({ sessionId: "s1", kind: "lesson", itemId: "variables", course: "code", passed: true, correct: 6, answered: 6, mistakes: 0, maxCombo: 6, comboBonus: 0, ...p });

    it("triggers on the first lesson of the day only", () => {
      useStore.setState({ streak: { count: 4, last: addDays(today(), -1) } });
      const first = useStore.getState().finishRun(run());
      expect(first.streakBefore).toBe(4);
      expect(first.streakAfter).toBe(5);
      expect(first.streakMoment).toBe("daily");
      expect(first.streakFrom).toBe(4);
      // The streak screen marks the day once it is on screen (EndSequence -> markStreakShown).
      useStore.getState().markStreakShown(first.day);
      expect(useStore.getState().streakShown).toBe(today());
      const second = useStore.getState().finishRun(run({ sessionId: "s2", itemId: "loops" }));
      expect(second.streakMoment).toBeNull();
      // Even if the streak were reset and grew again the same day, the moment does not repeat.
      useStore.setState({ streak: { count: 0, last: "" } });
      expect(useStore.getState().finishRun(run({ sessionId: "s3", itemId: "if" })).streakMoment).toBeNull();
    });
    // Regression (owner report 2026-12-21: "today I got day 6 and no streak animation showed"). Day 5 was on the
    // 19th, a shield covered the 20th, and the first lesson on the 21st made it day 6. The day used to be marked as
    // celebrated the moment the lesson ended, before the streak step was on screen, and only a run that itself grew
    // the streak could show it. So when that first lesson's end never reached the streak step (the app closed or was
    // reloaded first), the day's celebration was gone, and the next lesson that day could not show it either.
    it("a streak moment that never reached the screen plays on the next lesson that day (shield-covered day 6)", () => {
      useStore.setState({ streak: { count: 5, last: addDays(today(), -2) }, freezes: 1, shieldDays: [], streakShown: addDays(today(), -2) });
      const first = useStore.getState().finishRun(run());
      expect(first).toMatchObject({ streakBefore: 5, streakAfter: 6, streakMoment: "daily", streakFrom: 5, usedFreeze: true });
      // The end screen never got to the streak step: nothing marked the day as seen.
      expect(useStore.getState().streakShown).not.toBe(today());
      const second = useStore.getState().finishRun(run({ sessionId: "s2", itemId: "loops" }));
      expect(second).toMatchObject({ streakBefore: 6, streakAfter: 6, streakMoment: "daily", streakFrom: 5 });
      useStore.getState().markStreakShown(second.day);
      // Seen once: later lessons that day stay quiet, and a failed run never shows it.
      expect(useStore.getState().finishRun(run({ sessionId: "s3", itemId: "if" })).streakMoment).toBeNull();
      expect(useStore.getState().finishRun(run({ sessionId: "s4", itemId: "lists", passed: false })).streakMoment).toBeNull();
    });
    it("a failed first run of the day leaves the moment for the first passed one", () => {
      useStore.setState({ streak: { count: 4, last: addDays(today(), -1) } });
      expect(useStore.getState().finishRun(run({ passed: false })).streakMoment).toBeNull();
      expect(useStore.getState().finishRun(run({ sessionId: "s2" }))).toMatchObject({ streakMoment: "daily", streakFrom: 4, streakAfter: 5 });
    });
    it("shows the milestone instead of the daily moment and keeps its gems", () => {
      useStore.setState({ streak: { count: 6, last: addDays(today(), -1) } });
      const r = useStore.getState().finishRun(run());
      expect(r.streakMoment).toBe("milestone");
      expect(r.streakMilestone).toBe(7);
      expect(r.milestoneGems).toBeGreaterThan(0);
    });
    it("queues finished runs until a cloud save, once each", () => {
      useStore.getState().finishRun(run());
      useStore.getState().finishRun(run());
      const q = useStore.getState().pendingRuns;
      expect(q).toHaveLength(1);
      expect(q[0]).toMatchObject({ id: "s1", day: today(), item: "variables" });
      useStore.getState().markSynced(q[0].at);
      expect(useStore.getState().pendingRuns).toHaveLength(0);
    });
  });
});
