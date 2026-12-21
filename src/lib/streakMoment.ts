// Which full-screen streak moment a finished lesson shows: the milestone celebration (with its gems) on milestone
// days, otherwise the daily "streak extended" moment on the first passed lesson of the day. Works the same offline:
// it only reads the progress on this device.
//
// "Shown" means the learner actually saw the streak screen (the end sequence reached its streak step, or the streak
// card opened), not that a lesson ended. The day is marked from the screen itself (store.markStreakShown), so a
// celebration that never reached the screen (the app was closed, reloaded or killed by Android before the streak
// step, the lesson end was swapped away) is not lost for the rest of the day: the next passed lesson that day plays
// it, rolling the counter from yesterday's count to today's.
export type StreakMoment = "milestone" | "daily" | null;

export interface StreakMomentRun {
  passed: boolean;
  streakBefore: number;
  streakAfter: number;
  streakMilestone: number | null;
  /** The streak already reached `day` before this run (an earlier lesson today extended it). */
  extendedToday?: boolean;
}

export function streakMoment(run: StreakMomentRun, lastShown: string, day: string): StreakMoment {
  if (!run.passed) return null;
  if (run.streakAfter > run.streakBefore) {
    if (run.streakMilestone) return "milestone";
    return lastShown === day ? null : "daily";
  }
  // No growth in this run: today's growth came from an earlier lesson. Play its moment now if nobody saw it yet.
  if (run.extendedToday && run.streakAfter > 0 && lastShown !== day) return "daily";
  return null;
}

/** The count the streak screen rolls up from: the real "before" when this run grew it, else yesterday's count. */
export const streakFrom = (run: Pick<StreakMomentRun, "streakBefore" | "streakAfter">) =>
  run.streakAfter > run.streakBefore ? run.streakBefore : Math.max(0, run.streakAfter - 1);
