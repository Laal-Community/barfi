// Snow that breaks off the tab bar's winter cap when a notch opens under it, and falls down into the notch.
//
// Clumps and flakes break away from the cap's two edges as they retreat towards the rim, fall with gravity (flakes
// flutter, clumps tumble), hit the notch's curved inner wall with a small bounce, slide down along it, puff powder on
// a hard landing, pile softly at the bottom of the hollow and melt away. Positions are kept relative to the notch's
// centre so the pile rides along with the notch's last elastic settle. Pure simulation (seeded, no DOM): BottomNav draws
// it on a canvas clipped to the inside of the notch. Capped at MAX particles and a short life; idle costs nothing.

import { RN, CY } from "./morph";

export const MAX = 64;          // clumps + flakes
export const MAX_PUFFS = 12;
export const G = 1150;          // gravity, px/s^2 (a 38 px deep notch takes ~0.25 s to fall)
export const LIFE = 2.4;        // nothing lives longer than this (s)

export type Kind = "clump" | "flake" | "puff";
export interface Particle {
  kind: Kind;
  x: number; y: number;       // in the bar's coordinates (x from its left edge, y from its top edge)
  vx: number; vy: number;
  rot: number; vr: number;
  r: number;                  // radius (px)
  sprite: number;
  age: number; alpha: number; scale: number;
  m: number;                  // how much it adds to the pile once it rests (melts to 0)
  settled: number;            // seconds since it came to rest, -1 while moving
  melt: number;               // how long it rests before melting (s)
  puffed: boolean;
  phase: number;
  gone: boolean;
}

/** Small seeded PRNG (mulberry32), so offline renders and tests are repeatable. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PILE_BINS = 15, PILE_SPAN = 1.5, PILE_MAX = 6.5; // the pile's height along the bottom of the notch, by angle from the bottom

export class SnowFall {
  ps: Particle[] = [];
  /** The notch this snow falls into: its centre (the bar's coordinates). */
  cx = 0; cy = CY;
  fading = false;
  private rand: () => number;
  private carry = 0;
  private seq = 0;
  /** The pile's height (px) along the bottom of the notch, by angle from straight down (-PILE_SPAN..PILE_SPAN). */
  readonly pile = new Float64Array(PILE_BINS);

  constructor(cx: number, seed = 1) { this.cx = cx; this.rand = rng(seed); }

  get active(): boolean { return this.ps.length > 0; }
  get count(): number { return this.ps.filter((p) => p.kind !== "puff").length; }

  /**
   * The cap's opening grew from half-width h0 to h1 (px) over the notch: break off snow along both retreating edges.
   * capTop(x) is the cap's top at x, edgeY(x) the bar's edge under it (the bar's coordinates).
   */
  breakOff(h0: number, h1: number, capTop: (x: number) => number, edgeY: (x: number) => number) {
    // The middle of the cap is already hidden behind the circle; what shows is snow breaking off the two rims.
    const lo = 16;
    if (h1 <= Math.max(h0, lo)) return;
    const R = this.rand;
    const n = (h1 - Math.max(h0, lo)) * 1.55 + this.carry;
    const whole = Math.floor(n);
    this.carry = n - whole;
    for (let i = 0; i < whole; i++) {
      if (this.count >= MAX) break;
      const side = (i + this.seq++) % 2 === 0 ? 1 : -1;
      const x = this.cx + side * (RN + 1.5 - 5 * R());     // on the rim, right at the notch's mouth
      const top = capTop(x), bot = edgeY(x);
      const clump = R() < 0.58;
      this.ps.push({
        kind: clump ? "clump" : "flake",
        x, y: top + (bot - top) * (0.2 + 0.6 * R()),
        vx: -side * (2 + 14 * R()),                       // tips over the rim inwards: down the wall, never off the bar
        vy: 4 + 30 * R(),
        rot: (R() - 0.5) * 1.2, vr: (R() - 0.5) * (clump ? 9 : 4),
        r: clump ? 2.3 + 2.6 * Math.pow(R(), 1.5) : 1 + R(),
        sprite: Math.floor(R() * 6), age: 0, alpha: 1, scale: 1, m: 1, settled: -1,
        melt: 0.45 + 0.55 * R(), puffed: false, phase: R() * 6.28, gone: false,
      });
      if (clump && R() < 0.3) this.puff(x, top + 2, 0.7, -side);
    }
  }

  private puff(x: number, y: number, size: number, dir = 0) {
    if (this.ps.filter((p) => p.kind === "puff").length >= MAX_PUFFS) return;
    const R = this.rand;
    this.ps.push({ kind: "puff", x, y, vx: dir * 10 + (R() - 0.5) * 16, vy: -14 - 12 * R(), rot: R() * 6.28, vr: (R() - 0.5) * 2,
      r: 6 * size + 3 * R(), sprite: 0, age: 0, alpha: 0.5 + 0.2 * R(), scale: 0.45, m: 0, settled: -1, melt: 0, puffed: true, phase: 0, gone: false });
  }

  /** The wall's effective radius at angle a (from straight down): the notch minus the pile already there. */
  private wall(a: number, r: number): number {
    const f = (a / PILE_SPAN + 1) / 2 * (PILE_BINS - 1);
    const i = Math.max(0, Math.min(PILE_BINS - 2, Math.floor(f))), w = clampN(f - i, 0, 1);
    const h = Math.abs(a) > PILE_SPAN ? 0 : this.pile[i] * (1 - w) + this.pile[i + 1] * w;
    return RN - r * 0.75 - h;
  }

  /** Advance by dt seconds; (cx, cy): the notch's centre now (it rides the circle's elastic settle). */
  step(dt: number, cx = this.cx, cy = this.cy) {
    this.cx = cx; this.cy = cy;
    dt = Math.min(dt, 1 / 30);
    // the pile, from what is resting now
    this.pile.fill(0);
    for (const p of this.ps) {
      if (p.kind === "puff" || p.settled < 0) continue;
      const a = Math.atan2(p.x - cx, p.y - cy);
      const f = (a / PILE_SPAN + 1) / 2 * (PILE_BINS - 1);
      const h = p.r * 0.5 * p.m;
      for (let k = -2; k <= 2; k++) {
        const i = Math.round(f) + k;
        if (i >= 0 && i < PILE_BINS) this.pile[i] = Math.min(PILE_MAX, this.pile[i] + h * (1 - Math.abs(k) * 0.3));
      }
    }
    for (const p of this.ps) {
      p.age += dt;
      if (p.kind === "puff") {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt;
        p.scale += dt * 2.6; p.alpha -= dt * 1.35; p.rot += p.vr * dt;
        if (p.alpha <= 0) p.gone = true;
        continue;
      }
      if (this.fading) { p.alpha -= dt * 6; p.m -= dt * 6; if (p.alpha <= 0) p.gone = true; continue; }
      if (p.settled >= 0) {
        p.settled += dt;
        // it sinks into the pile: the lump shows a little texture on the soft mound, then melts with it
        const sink = Math.min(1, p.settled / 0.22);
        p.alpha = 1 - 0.3 * sink;
        if (p.settled > p.melt) {
          const m = (p.settled - p.melt) / (p.kind === "flake" ? 0.3 : 0.55);
          p.m = Math.max(0, 1 - m); p.alpha *= p.m; p.scale = 1 - 0.25 * Math.min(1, m);
          if (p.m <= 0) p.gone = true;
        }
        continue;
      }
      // air: gravity, drag; flakes flutter side to side
      const drag = p.kind === "flake" ? 3.2 : 0.7;
      p.vy += G * dt * (p.kind === "flake" ? 0.55 : 1);
      if (p.kind === "flake") p.vx += Math.sin(p.age * 11 + p.phase) * 70 * dt;
      p.vx *= 1 - drag * dt; p.vy *= 1 - drag * dt * 0.5;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      // the notch's curved inner wall (only below the bar's top edge, where the wall is)
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
      const a = Math.atan2(dx, dy);
      const lim = this.wall(a, p.r);
      if (p.y > 0 && d > lim) {
        const nx = dx / d, ny = dy / d;
        p.x = cx + nx * lim; p.y = cy + ny * lim;
        const vn = p.vx * nx + p.vy * ny;
        if (vn > 0) {
          if (!p.puffed && p.kind === "clump" && vn > 95) {
            p.puffed = true;
            this.puff(p.x, p.y - 1, 0.55 + p.r * 0.06, -Math.sign(nx));
          }
          const e = p.kind === "clump" ? 0.22 : 0.05;     // a little bounce
          p.vx -= (1 + e) * vn * nx; p.vy -= (1 + e) * vn * ny;
        }
        // slide along the curve with friction; clumps roll
        const tx = -ny, ty = nx, vt = p.vx * tx + p.vy * ty;
        const fr = 1 - Math.min(1, (p.kind === "clump" ? 2.6 : 6) * dt);
        p.vx = p.vx * fr; p.vy = p.vy * fr;
        if (p.kind === "clump") p.vr = p.vr * 0.8 + (vt / Math.max(1, p.r)) * 0.2;
        if (Math.hypot(p.vx, p.vy) < 16 && Math.abs(a) < 1.05) { p.settled = 0; p.vx = p.vy = 0; p.vr = 0; }
      }
      if (p.age > 1.1 && p.settled < 0) p.settled = 0;   // anything still tumbling rests where it is
      if (p.age > LIFE) p.gone = true;
    }
    this.ps = this.ps.filter((p) => !p.gone);
  }
}

const clampN = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
