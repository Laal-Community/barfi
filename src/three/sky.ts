// Pure rules for the living scenery (no three.js here, so screens and tests import it freely):
//   * the Home diorama's sky follows Kabul local time (dawn, day, sunset, night with stars), read from Barfi's
//     server-anchored clock (lib/clock), never the phone's own clock;
//   * the snow over the diorama grows with the streak;
//   * the streak lantern glows brighter with the streak;
//   * the path's peaks: each course section ends at a named Afghan peak.

/** Kabul is UTC+4:30 all year (no daylight saving). */
export const KABUL_OFFSET_H = 4.5;

/** Hour of the day in Kabul (0 ≤ h < 24, with fractions) for a time in ms since 1970. */
export function kabulHour(ms: number): number {
  const h = (ms / 3_600_000 + KABUL_OFFSET_H) % 24;
  return h < 0 ? h + 24 : h;
}

export type SkyPhase = "dawn" | "day" | "sunset" | "night";
export type Rgb = readonly [number, number, number];

export interface SkyLook {
  phase: SkyPhase;
  /** Gradient colours of the sky, top and at the horizon (0..1 sRGB). */
  top: Rgb;
  horizon: Rgb;
  /** Sun height: −1 deep below the horizon … 1 at noon. */
  sun: number;
  /** How visible the stars are, 0..1. */
  stars: number;
  /** Key light colour and strength (sun by day, a cool moon at night). */
  light: Rgb;
  lightPower: number;
  /** Fill light from the sky. */
  ambient: number;
}

interface Key { h: number; top: Rgb; horizon: Rgb; light: Rgb; lightPower: number; ambient: number; stars: number }
const hex = (n: number): Rgb => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
// Hand-tuned keys over a Kabul day (December light: sunrise about 07:00, sunset about 16:50). Looped at 24.
const KEYS: readonly Key[] = [
  { h: 0, top: hex(0x070d1f), horizon: hex(0x16244a), light: hex(0x9fb6ff), lightPower: 0.55, ambient: 0.55, stars: 1 },
  { h: 5.4, top: hex(0x0a1430), horizon: hex(0x1d2d58), light: hex(0x9fb6ff), lightPower: 0.55, ambient: 0.55, stars: 1 },
  { h: 6.4, top: hex(0x34477d), horizon: hex(0xf3a77f), light: hex(0xffc39a), lightPower: 1.1, ambient: 0.8, stars: 0.25 },
  { h: 7.6, top: hex(0x5d9ad9), horizon: hex(0xcfe4f6), light: hex(0xfff0dc), lightPower: 1.9, ambient: 1.15, stars: 0 },
  { h: 12, top: hex(0x3f8fe0), horizon: hex(0xd9ecfb), light: hex(0xffffff), lightPower: 2.2, ambient: 1.25, stars: 0 },
  { h: 15.6, top: hex(0x4b8fd6), horizon: hex(0xe0eaf4), light: hex(0xfff2e0), lightPower: 1.9, ambient: 1.15, stars: 0 },
  { h: 16.7, top: hex(0x5a5f9e), horizon: hex(0xf59a6b), light: hex(0xffa86e), lightPower: 1.35, ambient: 0.85, stars: 0.05 },
  { h: 17.6, top: hex(0x262a5c), horizon: hex(0xc4637a), light: hex(0xd88aa0), lightPower: 0.8, ambient: 0.65, stars: 0.45 },
  { h: 18.6, top: hex(0x0a1430), horizon: hex(0x1d2d58), light: hex(0x9fb6ff), lightPower: 0.55, ambient: 0.55, stars: 1 },
  { h: 24, top: hex(0x070d1f), horizon: hex(0x16244a), light: hex(0x9fb6ff), lightPower: 0.55, ambient: 0.55, stars: 1 },
];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Which of the four looks a Kabul hour belongs to (for the scene's data-phase and the no-WebGL backdrop). */
export function phaseAt(hour: number): SkyPhase {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5.4 && h < 7.6) return "dawn";
  if (h >= 7.6 && h < 16.2) return "day";
  if (h >= 16.2 && h < 18.4) return "sunset";
  return "night";
}

/** The sky for a Kabul hour, blended smoothly between the keys. */
export function skyAt(hour: number): SkyLook {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = smooth(Math.min(1, Math.max(0, (h - a.h) / (b.h - a.h))));
  // the sun climbs from 07:00 to its noon height and sets at 16:50
  const sun = h >= 7 && h <= 16.85 ? Math.sin(((h - 7) / 9.85) * Math.PI) : -Math.min(1, Math.min(Math.abs(h - 7), Math.abs(h - 16.85), 24 - h + 7) / 2.5);
  return {
    phase: phaseAt(h), top: mixRgb(a.top, b.top, t), horizon: mixRgb(a.horizon, b.horizon, t), sun,
    stars: mix(a.stars, b.stars, t), light: mixRgb(a.light, b.light, t), lightPower: mix(a.lightPower, b.lightPower, t), ambient: mix(a.ambient, b.ambient, t),
  };
}

/** 0 for a new streak, about .5 at 18 days, 1 from a year on (log scale, like the streak flame). */
export const streakGrowth = (streak: number) => Math.min(1, Math.log10(1 + Math.max(0, Math.floor(streak))) / Math.log10(366));

export interface SnowLook { flakes: number; speed: number; size: number }
/**
 * The diorama's snowfall: a few flakes for a new streak, a proper snowfall by a month, a blizzard-ish fall at a year.
 * Low-end phones draw at most half as many flakes.
 */
export function snowFor(streak: number, lowEnd = false): SnowLook {
  const g = streakGrowth(streak);
  const flakes = Math.round(24 + g * 336);
  return { flakes: lowEnd ? Math.min(160, Math.round(flakes / 2)) : flakes, speed: 0.35 + g * 0.45, size: 1 + g * 0.6 };
}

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

/**
 * The peaks a course climbs: each section ends at one, in this order (a longer course starts again from the first).
 * Afghan mountains and passes, named the way each language names them. The Pashto names await a native check.
 */
export const PEAKS: readonly { fa: string; ps: string; en: string }[] = [
  { fa: "سالنگ", ps: "سالنګ", en: "Salang" },
  { fa: "کوه بابا", ps: "بابا غر", en: "Koh-e Baba" },
  { fa: "سپین‌غر", ps: "سپین غر", en: "Spin Ghar" },
  { fa: "هندوکش", ps: "هندوکش", en: "Hindu Kush" },
  { fa: "پامیر", ps: "پامیر", en: "Pamir" },
  { fa: "نوشاخ", ps: "نوشاخ", en: "Noshaq" },
];
export const peakFor = (section: number) => PEAKS[((section % PEAKS.length) + PEAKS.length) % PEAKS.length];

/**
 * Footprints along one trail segment (a cubic Bézier from a to b with both control points at the middle height, the
 * shape UnitPath draws): points every `gap` px along it, each with the direction of travel (radians) and which foot.
 */
export function footprints(a: { x: number; y: number }, b: { x: number; y: number }, gap = 17, margin = 36): { x: number; y: number; angle: number; left: boolean }[] {
  const my = (a.y + b.y) / 2;
  const at = (t: number) => {
    const u = 1 - t;
    const x = u * u * u * a.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t * t * t * b.x;
    const y = u * u * u * a.y + 3 * u * u * t * my + 3 * u * t * t * my + t * t * t * b.y;
    return { x, y };
  };
  // walk the curve in small steps, dropping a print every `gap` px of length, keeping clear of the two nodes
  const steps = 80;
  const pts: { x: number; y: number; angle: number; left: boolean }[] = [];
  let prev = at(0), run = 0, total = 0;
  const lens: number[] = [0];
  for (let i = 1; i <= steps; i++) { const p = at(i / steps); total += Math.hypot(p.x - prev.x, p.y - prev.y); lens.push(total); prev = p; }
  prev = at(0);
  let next = margin, left = true;
  for (let i = 1; i <= steps && total - margin > 0; i++) {
    const p = at(i / steps);
    run = lens[i];
    if (run >= next && run <= total - margin) {
      const angle = Math.atan2(p.y - prev.y, p.x - prev.x);
      // step a little to each side of the line, alternating feet
      const side = left ? -5 : 5;
      pts.push({ x: p.x + Math.cos(angle + Math.PI / 2) * side, y: p.y + Math.sin(angle + Math.PI / 2) * side, angle, left });
      left = !left;
      next += gap;
    }
    prev = p;
  }
  return pts;
}
