// What only Barfi Super gets, beyond energy and the tutor (lib/superPlan.ts):
// - Mistakes practice (the "mistakes" mode in Practice). The free plan sees it locked.
// - Jump exams without limit. The free plan gets JUMPS_FREE_PER_WEEK a week (weeks start on Saturday, as in
//   Afghanistan and Iran). Counted on this device when a jump exam starts.
// - Super looks: the Super scarf for Barfi, the Super frame and the Super colour theme. They cost no gems, can only be
//   taken and worn while Super is active, and come off by themselves when it ends (they stay owned for next time).
import { addDays } from "./text";

export const JUMPS_FREE_PER_WEEK = 1;
const JUMP_KEY = "barfi-jump-log";

/** The Saturday a YYYY-MM-DD day's week starts on. */
export function weekStart(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return day;
  return addDays(day, -((d.getUTCDay() + 1) % 7));
}

/** Jump exams started in `day`'s week, from a log of days. */
export const jumpsInWeek = (log: readonly string[], day: string) => log.filter((d) => weekStart(d) === weekStart(day)).length;

/** May the learner start a jump exam on `day`? Super always may. */
export const canJump = (log: readonly string[], day: string, superActive: boolean) => superActive || jumpsInWeek(log, day) < JUMPS_FREE_PER_WEEK;

export function readJumpLog(): string[] {
  try { const v = JSON.parse(localStorage.getItem(JUMP_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(-20) : []; } catch { return []; }
}
export function logJump(day: string): void {
  try { localStorage.setItem(JUMP_KEY, JSON.stringify([...readJumpLog(), day].slice(-20))); } catch { /* no storage */ }
}

/** Shop items only Super can take (free of gems). */
export const SUPER_ITEMS = ["outfit-scarf-super", "frame-super"] as const;
export const isSuperItem = (id: string) => (SUPER_ITEMS as readonly string[]).includes(id);
/** The Super colour theme. */
export const SUPER_THEME = "super";
/** The Super frame value. */
export const SUPER_FRAME = "super";
