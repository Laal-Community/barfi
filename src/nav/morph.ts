// The phone tab bar's liquid morph: pure geometry and timing, no DOM, so it can be tested and rendered offline.
//
// Coordinates are CSS px in the bar's own box: x from the bar's left edge (physical, so RTL and LTR are the same),
// y from the bar's top edge, growing downwards. The selected tab is a raised circle (radius R) whose centre sits CY px
// below the bar's top; the bar has a curved notch (radius RN = R + GAP) around it. During a change the notch and the
// circle travel together as one liquid surface: the old notch fills back in and flattens, the bar's edge stretches
// towards the new tab, the circle squashes and stretches with a gooey bridge back to where it came from, and it pops up
// into the new notch with a small elastic overshoot.

export const BUB = 54;          // the raised circle's diameter
export const RAISE = 22;        // how far the circle rises above the bar's top edge
export const GAP = 6;           // air between the circle and the notch
export const R = BUB / 2;
export const CY = R - RAISE;    // circle (and notch) centre, below the bar's top edge
export const RN = R + GAP;      // notch radius
export const CORNER = 24;       // the bar's corner radius
export const CAP_HALF = 35;     // half the width of the snow cap's opening over a fully open notch
export const MORPH_MS = 2160;   // one tab change: slow, as the owner chose (Dec 22, 2026; 4x the first 540 ms)
export const FADE_MS = 200;     // reduced motion: a quick cross-fade instead

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const smoothstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** Polynomial smooth maximum: like max(a, b) but joins the two with a round fillet of size k (a liquid join). */
export function smax(a: number, b: number, k: number): number {
  if (k <= 0) return Math.max(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
}

// ---- Timing curves: a smooth goal followed by a spring, sampled once into tables ----
const STEPS = 720;
function springTable(goal: (u: number) => number, omega: number, zeta: number): Float64Array {
  const out = new Float64Array(STEPS + 1);
  let x = goal(0), v = 0;
  const sub = 8, dt = 1 / STEPS / sub;
  out[0] = x;
  for (let i = 1; i <= STEPS; i++) {
    for (let s = 0; s < sub; s++) {
      const u = (i - 1 + s / sub) / STEPS;
      const a = omega * omega * (goal(u) - x) - 2 * zeta * omega * v;
      v += a * dt; x += v * dt;
    }
    out[i] = x;
  }
  // The last 8% eases the spring onto its exact rest value, so every change ends pixel-exact.
  const end = goal(1);
  for (let i = 0; i <= STEPS; i++) out[i] = end + (out[i] - end) * (1 - smoothstep(0.9, 1, i / STEPS));
  return out;
}
function sample(t: Float64Array, u: number): number {
  const f = clamp(u) * STEPS, i = Math.min(STEPS - 1, Math.floor(f)), w = f - i;
  return t[i] * (1 - w) + t[i + 1] * w;
}
function slope(t: Float64Array, u: number): number {
  const h = 1 / STEPS;
  return (sample(t, u + h) - sample(t, u - h)) / (2 * h);
}
/** Travel: 0 -> 1, eases in, flows, overshoots a few percent and settles. */
const TRAVEL = springTable((u) => easeInOutCubic(clamp(u / 0.6)), 21, 0.5);
const SINK = 7;
/** Vertical: the circle sinks into the liquid as it flows (px, down), then pops up past its rest and settles. */
const LIFT = springTable((u) => SINK * Math.sin(Math.PI * clamp(u / 0.56)) - 5 * Math.sin(Math.PI * clamp((u - 0.5) / 0.26)), 30, 0.42);

export const travelAt = (u: number) => sample(TRAVEL, u);
export const liftAt = (u: number) => sample(LIFT, u);

export interface IconState { o: number; s: number }
export interface Frame {
  lx: number; ly: number;            // lead circle centre
  sx: number; sy: number;            // its squash and stretch
  tx: number; ty: number; tr: number; // the trailing blob (tr = 0: gone)
  k: number;                          // how liquid the bar's edge is (smooth-max fillet size)
  oldIcon: IconState; newIcon: IconState;
  alpha: number;                      // the circle's opacity (only the reduced-motion fade uses it)
}

/** The circle sitting still over x. */
export function restFrame(x: number): Frame {
  return { lx: x, ly: CY, sx: 1, sy: 1, tx: x, ty: CY, tr: 0, k: 6, oldIcon: { o: 0, s: 1 }, newIcon: { o: 1, s: 1 }, alpha: 1 };
}

/** One frame of the change from the circle at x=a to the tab at x=b, u in [0, 1] (MORPH_MS). */
export function morphAt(a: number, b: number, u: number): Frame {
  u = clamp(u);
  if (u >= 1 || a === b) return restFrame(b);
  const d = b - a, dist = Math.abs(d);
  const p = travelAt(u);
  const lx = a + d * p;
  const ly = CY + liftAt(u);
  // Squash along the travel in proportion to speed (px per ms), stretch up as it pops.
  const speed = Math.abs(slope(TRAVEL, u)) * dist / MORPH_MS;
  const s = Math.min(0.24, speed * 0.42);
  const rise = clamp(-slope(LIFT, u) / MORPH_MS * 0.9, -0.12, 0.14);
  const sx = (1 + s) * (1 - rise * 0.6);
  const sy = (1 / (1 + s)) * (1 + rise);
  // The blob left behind trails the circle part of the way, shrinking, and the bridge between them snaps.
  const tf = easeInOutCubic(clamp((u - 0.06) / 0.5)) * 0.5;
  const tx = a + d * tf;
  const tr = R * Math.pow(1 - smoothstep(0, 0.52, u), 1.15);
  const ty = CY + 2 * Math.sin(Math.PI * clamp(u / 0.52));
  const k = 6 + 10 * Math.sin(Math.PI * clamp(u / 0.75));
  const fo = smoothstep(0, 0.3, u);
  const ni = smoothstep(0.48, 0.74, u);
  const pop = Math.sin(Math.PI * clamp((u - 0.6) / 0.4)) * (1 - smoothstep(0.85, 1, u));
  return {
    lx, ly, sx, sy, tx, ty, tr, k,
    oldIcon: { o: 1 - fo, s: 1 - 0.45 * fo },
    newIcon: { o: ni, s: 0.55 + 0.45 * ni + 0.14 * pop },
    alpha: 1,
  };
}

/** Reduced motion: no travel; fade out at a, fade in at b. */
export function fadeAt(a: number, b: number, u: number): Frame {
  u = clamp(u);
  const f = restFrame(u < 0.5 ? a : b);
  f.alpha = u < 0.5 ? 1 - u * 2 : u * 2 - 1;
  f.oldIcon = { o: u < 0.5 ? 1 : 0, s: 1 };
  f.newIcon = { o: u < 0.5 ? 0 : 1, s: 1 };
  if (u >= 1) f.alpha = 1;
  return f;
}

// ---- The bar's outline ----

/** Lower edge of a notch around (cx, cy), radius rn, stretched sideways by sw; slopes back up past the rim. */
export function wellY(x: number, cx: number, cy: number, rn: number, sw: number): number {
  if (rn <= 0) return -1e6;
  const u = Math.abs(x - cx) / sw;
  return u <= rn ? cy + Math.sqrt(rn * rn - u * u) : cy - 3 * (u - rn);
}

/** The bar's top edge without a notch: flat, curving down into the rounded corners. */
export function baseY(x: number, W: number): number {
  const c = CORNER;
  if (x < c) { const dx = c - Math.max(0, x); return c - Math.sqrt(Math.max(0, c * c - dx * dx)); }
  if (x > W - c) { const dx = Math.min(W, x) - (W - c); return c - Math.sqrt(Math.max(0, c * c - dx * dx)); }
  return 0;
}

/** The hollow of the notch under the circle (between the plain bar edge and the notched one), for its inner shade. */
export function wellPath(W: number, f: Frame): string {
  const a = Math.max(0, f.lx - (RN + 10) * f.sx), b = Math.min(W, f.lx + (RN + 10) * f.sx);
  const top: string[] = [], bot: string[] = [];
  for (let x = a; x <= b; x += 1) { top.push(`${n(x)} ${n(baseY(x, W))}`); bot.push(`${n(x)} ${n(topY(x, W, f))}`); }
  return `M${top.join("L")}L${bot.reverse().join("L")}Z`;
}

/** The bar's top edge at x for a frame: the base, smoothly joined with the lead notch and the trailing one. */
export function topY(x: number, W: number, f: Frame): number {
  let y = smax(baseY(x, W), wellY(x, f.lx, f.ly, RN, f.sx), f.k);
  if (f.tr > 0.5) y = smax(y, wellY(x, f.tx, f.ty, f.tr + GAP * (f.tr / R), 1), f.k);
  return y;
}

/** x samples: 2 px apart on the flat, 1 px near the notches, finer still in the corners. */
export function sampleXs(W: number, f: Frame): number[] {
  const xs: number[] = [];
  const near = (x: number) => Math.abs(x - f.lx) < RN * f.sx + 22 || (f.tr > 0.5 && Math.abs(x - f.tx) < f.tr + GAP + 22);
  let x = 0;
  while (x < W) {
    xs.push(x);
    x += x < 6 || x > W - 6 ? 0.5 : x < CORNER || x > W - CORNER || near(x) ? 1 : 2;
  }
  xs.push(W);
  return xs;
}

const n = (v: number) => (Math.round(v * 100) / 100).toString();

/** The bar as one SVG path (W x H, corner CORNER) with the morphing notch cut into its top edge. */
export function barPath(W: number, H: number, f: Frame): string {
  const xs = sampleXs(W, f);
  let d = `M0 ${n(topY(0, W, f))}`;
  for (let i = 1; i < xs.length; i++) d += `L${n(xs[i])} ${n(topY(xs[i], W, f))}`;
  const c = CORNER;
  d += `L${n(W)} ${n(H - c)}A${c} ${c} 0 0 1 ${n(W - c)} ${n(H)}L${c} ${n(H)}A${c} ${c} 0 0 1 0 ${n(H - c)}Z`;
  return d;
}

// ---- The snow cap resting on the bar ----

export interface Gap { x: number; o: number } // an opening in the cap over a notch, o: 0 closed .. 1 fully open

/** Thickness of the snow above the edge (px): a soft, uneven drift. */
export function capThick(x: number): number {
  const mound = (t: number) => Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * t), 0.7); // rounded drifts, soft dips
  return 5.2 + 3.2 * mound(x / 46 + 0.2) + 1.4 * mound(x / 19 + 0.55);
}
/** How far the snow hangs over the edge (px): a thin lip with a few rounded drips. */
export function capDrip(x: number): number {
  let d = 1.6 + 0.5 * Math.sin(x * 0.31);
  for (const [c, h, w] of DRIPS) { const p = ((x - c) % 97 + 97) % 97 - 48.5; d += h * Math.exp(-(p * p) / (w * w)); }
  return d;
}
const DRIPS: [number, number, number][] = [[11, 3.6, 4.2], [41, 2.6, 3.6], [70, 4.2, 4.4]];

/** How much snow is at x (0..1): tapers at the bar's ends and opens around each notch. */
export function capPresence(x: number, W: number, gaps: Gap[]): number {
  let m = smoothstep(12, 24, x) * smoothstep(12, 24, W - x);
  for (const g of gaps) {
    if (g.o <= 0) continue;
    const hw = CAP_HALF * g.o;
    m *= smoothstep(hw - 5.5, hw + 0.5, Math.abs(x - g.x));
  }
  return m;
}

/** The cap as an SVG path (top contour left to right, then the underside back), draped over the bar's edge. */
export function capPath(W: number, f: Frame, gaps: Gap[], dy = 0): string {
  const xs = sampleXs(W, f);
  const top: string[] = [], bot: string[] = [];
  for (const x of xs) {
    const t = topY(x, W, f);
    // where the edge plunges into a notch (under the circle) the cap thins away instead of lining the hollow
    const y = t + dy, m = capPresence(x, W, gaps) * (1 - smoothstep(5, 14, t - baseY(x, W)));
    top.push(`${n(x)} ${n(y - capThick(x) * m)}`);
    bot.push(`${n(x)} ${n(y + capDrip(x) * m)}`);
  }
  return `M${top.join("L")}L${bot.reverse().join("L")}Z`;
}

/** Half-open width of the cap over a gap (where clumps break off its edges). */
export const capHalf = (o: number) => CAP_HALF * clamp(o);

// ---- The raised circle: a metaball of the lead circle and the blob it leaves behind ----

type P = [number, number];
const dirv = (a: number, r: number): P => [Math.cos(a) * r, Math.sin(a) * r];
const add = (p: P, q: P): P => [p[0] + q[0], p[1] + q[1]];
const dst = (p: P, q: P) => Math.hypot(p[0] - q[0], p[1] - q[1]);

/** The liquid bridge between two circles (empty when they are too far apart or one holds the other). */
export function bridgePath(c1: P, r1: number, c2: P, r2: number, v = 0.5, handle = 2.4): string {
  const d = dst(c1, c2);
  if (r1 <= 0 || r2 <= 0.5 || d > r1 + r2 * 2.5 || d <= Math.abs(r1 - r2) + 0.01) return "";
  let u1 = 0, u2 = 0;
  if (d < r1 + r2) {
    u1 = Math.acos(clamp((r1 * r1 + d * d - r2 * r2) / (2 * r1 * d), -1, 1));
    u2 = Math.acos(clamp((r2 * r2 + d * d - r1 * r1) / (2 * r2 * d), -1, 1));
  }
  const ac = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
  const spread = Math.acos(clamp((r1 - r2) / d, -1, 1));
  const a1 = ac + u1 + (spread - u1) * v, a2 = ac - u1 - (spread - u1) * v;
  const a3 = ac + Math.PI - u2 - (Math.PI - u2 - spread) * v, a4 = ac - Math.PI + u2 + (Math.PI - u2 - spread) * v;
  const p1 = add(c1, dirv(a1, r1)), p2 = add(c1, dirv(a2, r1)), p3 = add(c2, dirv(a3, r2)), p4 = add(c2, dirv(a4, r2));
  const d2 = Math.min(v * handle, dst(p1, p3) / (r1 + r2)) * Math.min(1, (d * 2) / (r1 + r2));
  const h1 = add(p1, dirv(a1 - Math.PI / 2, r1 * d2)), h2 = add(p2, dirv(a2 + Math.PI / 2, r1 * d2));
  const h3 = add(p3, dirv(a3 + Math.PI / 2, r2 * d2)), h4 = add(p4, dirv(a4 - Math.PI / 2, r2 * d2));
  const q = (p: P) => `${n(p[0])} ${n(p[1])}`;
  // close through both circles' centres so the bridge always overlaps them (no hairline seam)
  return `M${q(p1)}C${q(h1)} ${q(h3)} ${q(p3)}L${q(c2)}L${q(p4)}C${q(h4)} ${q(h2)} ${q(p2)}L${q(c1)}Z`;
}
