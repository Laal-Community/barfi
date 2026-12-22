// Pure rules for the streak scenery (no three.js here, so screens and tests import it freely): the streak lantern
// glows brighter with the streak.

/** 0 for a new streak, about .5 at 18 days, 1 from a year on (log scale). */
export const streakGrowth = (streak: number) => Math.min(1, Math.log10(1 + Math.max(0, Math.floor(streak))) / Math.log10(366));

export interface LanternLook {
  /** Is anything burning (a streak of at least one day)? */
  lit: boolean;
  /** Strength of the flame and the light it throws, 0..1. */
  glow: number;
  /** Size of the soft halo around the lantern, relative to the lantern. */
  halo: number;
  /** How fast the flame flickers (Hz). */
  flicker: number;
}
/** The streak lantern: dark at 0, a small warm glow on day 1, brighter by the week, radiant by a year. */
export function lanternLook(streak: number, learnedToday = true): LanternLook {
  const d = Math.max(0, Math.floor(streak));
  if (!d) return { lit: false, glow: 0, halo: 0, flicker: 0 };
  const g = streakGrowth(d);
  // a streak that still needs today's lesson burns a little lower until it is kept
  const glow = Math.min(1, (0.32 + g * 0.68) * (learnedToday ? 1 : 0.75));
  return { lit: true, glow, halo: 1.2 + glow * 1.6, flicker: 5 + glow * 4 };
}
