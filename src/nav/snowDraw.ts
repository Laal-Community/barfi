// Draws SnowFall particles: pre-rendered sprites (irregular, shaded clumps; soft flakes; powder puffs), so each frame
// is only a few dozen drawImage calls on a small canvas, clipped to the inside of the notch.

import type { SnowFall } from "./snow";
import { RN } from "./morph";
import { rng, PILE_BINS, PILE_SPAN } from "./snow";

interface Sprites { clumps: HTMLCanvasElement[]; flake: HTMLCanvasElement; puff: HTMLCanvasElement }
let cache: Sprites | null = null;

const SPR = 48; // sprite size in device px for a clump of radius SPR_R css px at scale 1

function canvas(w: number, h = w) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

/** A clump of packed snow: a lumpy, granular outline (many small lobes), bright white lit from the top left, a cool
 *  blue-grey underside and a soft cast shade so it reads on a white page, and a couple of glints. */
function clump(seed: number): HTMLCanvasElement {
  const R = rng(seed * 977 + 13), c = canvas(SPR), g = c.getContext("2d")!;
  const s = SPR / 2, r = SPR * 0.2;
  const lobes: [number, number, number][] = [[0, 0, r * 1.05]];
  const n = 7 + Math.floor(R() * 5);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = r * (0.45 + 0.55 * R());
    lobes.push([Math.cos(a) * d, Math.sin(a) * d * 0.85, r * (0.28 + 0.4 * R())]);
  }
  const shape = () => { g.beginPath(); for (const [x, y, rr] of lobes) { g.moveTo(s + x + rr, s + y); g.arc(s + x, s + y, rr, 0, Math.PI * 2); } };
  // body with a soft cast shade under it
  g.save();
  g.shadowColor = "rgba(64,96,146,.55)"; g.shadowBlur = 3; g.shadowOffsetX = 1; g.shadowOffsetY = 2;
  shape(); g.fillStyle = "#eef4fb"; g.fill();
  g.restore();
  g.save(); shape(); g.clip();
  const body = g.createRadialGradient(s - r * 0.5, s - r * 0.6, r * 0.1, s, s, r * 1.9);
  body.addColorStop(0, "#ffffff"); body.addColorStop(0.55, "#f8fbfe"); body.addColorStop(1, "#c6d7ec");
  g.fillStyle = body; g.fillRect(0, 0, SPR, SPR);
  // grain: tiny cool and bright specks
  for (let i = 0; i < 30; i++) {
    const x = s + (R() - 0.5) * r * 3, y = s + (R() - 0.5) * r * 3;
    g.fillStyle = R() < 0.4 ? "rgba(120,152,196,.25)" : "rgba(255,255,255,.95)";
    g.beginPath(); g.arc(x, y, 0.5 + R() * 0.9, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  // glints
  g.fillStyle = "rgba(255,255,255,1)";
  for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(s - r * (0.1 + 0.5 * R()), s - r * (0.2 + 0.5 * R()), 0.8 + R() * 0.7, 0, Math.PI * 2); g.fill(); }
  return c;
}

function sprites(): Sprites {
  if (cache) return cache;
  const clumps = Array.from({ length: 6 }, (_, i) => clump(i + 1));
  // a flake / loose grain: a small bright dot with a soft cool shade, so it shows on white
  const flake = canvas(16), f = flake.getContext("2d")!;
  f.shadowColor = "rgba(70,104,152,.6)"; f.shadowBlur = 2; f.shadowOffsetY = 1;
  const fg = f.createRadialGradient(7, 7, 0, 8, 8, 4.5);
  fg.addColorStop(0, "#ffffff"); fg.addColorStop(0.7, "#f4f8fd"); fg.addColorStop(1, "#dbe6f3");
  f.fillStyle = fg; f.beginPath(); f.arc(8, 8, 4.2, 0, Math.PI * 2); f.fill();
  const puff = canvas(64), p = puff.getContext("2d")!;
  // powder: a soft cloud of a few overlapping translucent blobs
  const pr = rng(7);
  for (let i = 0; i < 7; i++) {
    const x = 32 + (pr() - 0.5) * 22, y = 32 + (pr() - 0.5) * 16, rr = 10 + pr() * 12;
    const pg = p.createRadialGradient(x, y, 0, x, y, rr);
    pg.addColorStop(0, "rgba(255,255,255,.55)"); pg.addColorStop(0.6, "rgba(236,244,252,.25)"); pg.addColorStop(1, "rgba(220,234,248,0)");
    p.fillStyle = pg; p.fillRect(0, 0, 64, 64);
  }
  cache = { clumps, flake, puff };
  return cache;
}

/**
 * Draw one notch's snow in the bar's coordinates (css px; k = device px per css px, oy = the canvas's top margin). Everything is clipped to the
 * inside of the notch (its disk) plus the air just above the bar's mouth, so nothing ever shows over the bar.
 */
export function drawSnow(g: CanvasRenderingContext2D, s: SnowFall, nx: number, ny: number, mouthTop: number, k: number, oy: number) {
  if (!s.ps.length) return;
  const sp = sprites();
  g.save();
  g.setTransform(k, 0, 0, k, 0, oy * k);
  g.beginPath();
  g.arc(nx, ny, RN - 0.6, 0, Math.PI * 2);
  g.rect(nx - RN - 4, mouthTop, (RN + 4) * 2, -mouthTop + 0.5); // the air above the bar, over the mouth
  g.clip();
  // the soft pile at the bottom of the hollow (from what has come to rest), under the resting lumps
  let any = false;
  for (const h of s.pile) if (h > 0.2) { any = true; break; }
  if (any) {
    g.setTransform(k, 0, 0, k, 0, oy * k);
    g.globalAlpha = 1;
    const hAt = (a: number) => { const f = (a / PILE_SPAN + 1) / 2 * (PILE_BINS - 1), i = Math.max(0, Math.min(PILE_BINS - 2, Math.floor(f))), w = f - i; return s.pile[i] * (1 - w) + s.pile[i + 1] * w; };
    g.beginPath();
    const N = 40;
    for (let j = 0; j <= N; j++) { const a = -PILE_SPAN + (2 * PILE_SPAN * j) / N, rr = RN + 1 - hAt(a); const x = nx + Math.sin(a) * rr, y = ny + Math.cos(a) * rr; if (j) g.lineTo(x, y); else g.moveTo(x, y); }
    for (let j = N; j >= 0; j--) { const a = -PILE_SPAN + (2 * PILE_SPAN * j) / N; g.lineTo(nx + Math.sin(a) * (RN + 2), ny + Math.cos(a) * (RN + 2)); }
    g.closePath();
    const pg = g.createRadialGradient(nx, ny, RN - 6.5, nx, ny, RN + 1);
    pg.addColorStop(0, "#ffffff"); pg.addColorStop(0.7, "#fbfdff"); pg.addColorStop(1, "#dbe6f3");
    g.fillStyle = pg; g.fill();
    g.lineWidth = 0.7; g.strokeStyle = "rgba(92,126,172,.45)"; g.stroke();
  }
  for (const pass of [0, 1]) {
    for (const p of s.ps) {
      if ((p.kind === "puff") !== (pass === 1)) continue; // powder drifts in front
      g.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      const img = p.kind === "puff" ? sp.puff : p.kind === "flake" ? sp.flake : sp.clumps[p.sprite % sp.clumps.length];
      const size = p.r * (p.kind === "puff" ? 2 : p.kind === "flake" ? 3.6 : 3.2) * p.scale;
      const c = Math.cos(p.rot) * k, sn = Math.sin(p.rot) * k;
      g.setTransform(c, sn, -sn, c, p.x * k, (p.y + oy) * k);
      g.drawImage(img, -size / 2, -size / 2, size, size);
    }
  }
  g.restore();
}
