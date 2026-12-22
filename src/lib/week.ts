// The week, in one place. Barfi's week starts on SATURDAY (شنبه) and ends on Friday (جمعه), as weeks are counted in
// Afghanistan. Everything that groups days into weeks uses these helpers: weekly quests and goals, the weekly recap,
// the streak week strip and calendar, the league week (public.weekly_xp, see supabase/migrations/0017_saturday_week*.sql)
// and the admin charts. The day itself is the learner's local calendar day, taken from the server-anchored clock
// (lib/clock), so changing the phone's date cannot move a week either.

/** Day of the week the week starts on, as Date#getDay() counts (0 = Sunday … 6 = Saturday). */
export const WEEK_START_DAY = 6;
/** Index of each weekday inside a Saturday-first week: Saturday 0 … Friday 6. */
export const SAT_FIRST = ["sat", "sun", "mon", "tue", "wed", "thu", "fri"] as const;

/** Day of the week (0 = Sunday … 6 = Saturday) of a YYYY-MM-DD date. Calendar arithmetic only: no time zone. */
export function weekdayOf(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Position of `day` in its week: 0 for Saturday … 6 for Friday. */
export const weekIndex = (day: string) => (weekdayOf(day) - WEEK_START_DAY + 7) % 7;

/** A YYYY-MM-DD date `n` days after `day` (calendar arithmetic, never shifted by a time zone or DST). */
export function shiftDay(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** The Saturday that starts the week holding `day` (YYYY-MM-DD). */
export const weekStart = (day: string) => shiftDay(day, -weekIndex(day));
/** The Friday that ends the week holding `day`. */
export const weekEnd = (day: string) => shiftDay(weekStart(day), 6);
/** The seven days of the week holding `day`, Saturday first. */
export const weekDays = (day: string) => Array.from({ length: 7 }, (_, i) => shiftDay(weekStart(day), i));

/** The UTC midnight (ms) of the Saturday that starts the week holding the UTC day of `ms`. For server-side style buckets. */
export function weekStartUtcMs(ms: number): number {
  const d = new Date(ms);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() - WEEK_START_DAY + 7) % 7));
  return d.getTime();
}
