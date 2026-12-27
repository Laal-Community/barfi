// Stroke data for cursive handwriting (the "Cursive handwriting" sub-course of English): every small and big letter as
// joined, flowing strokes, and short words built by joining small letters the way they are written by hand.
//
// Same box and lines as lib/strokes (100 units high, y down), with the four handwriting lines of a cursive page:
//   ascender line 12 (tall letters and big letters reach it), middle line 44, baseline 80, descender line 96.
// Each letter is written in its own x range starting at 0. A small letter starts and ends on the joining height
// (JOIN, just above the baseline): it begins with an up-stroke from the left and ends with a tail rising to the right,
// so letters join into one stroke when they are placed side by side. Dots and crosses (i, j, t, x) come after the
// word, as strokes of their own, the way they are added when the word is finished.
// Letters are authored as SVG path data (M, L, C, Q; absolute coordinates) and sampled into polylines.

import type { Pt, Stroke } from "./strokes";

/** The height where joined small letters meet. */
export const JOIN = 76;
/** The lines of a cursive page (the same for big and small letters, so they can share a word). */
export const CURSIVE_LINES = { top: 12, mid: 44, base: 80, desc: 96 } as const;

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Sample SVG path data (absolute M, L, C, Q) into a polyline, about one point every 2.5 units. */
export function sampleSvg(d: string): Pt[] {
  const tokens = d.match(/[MLCQ]|-?\d*\.?\d+/g) ?? [];
  const out: Pt[] = [];
  let cmd = "", i = 0, cur: [number, number] = [0, 0];
  const num = () => parseFloat(tokens[i++]);
  const push = (p: [number, number]) => {
    const last = out[out.length - 1];
    if (!last || Math.hypot(last[0] - p[0], last[1] - p[1]) > 0.4) out.push([r1(p[0]), r1(p[1])]);
  };
  while (i < tokens.length) {
    if (/[MLCQ]/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === "M" || cmd === "L") {
      const p: [number, number] = [num(), num()];
      if (cmd === "L") {
        const n = Math.max(1, Math.ceil(Math.hypot(p[0] - cur[0], p[1] - cur[1]) / 2.5));
        for (let k = 1; k <= n; k++) push([cur[0] + ((p[0] - cur[0]) * k) / n, cur[1] + ((p[1] - cur[1]) * k) / n]);
      } else push(p);
      cur = p;
      if (cmd === "M") cmd = "L";
    } else if (cmd === "C" || cmd === "Q") {
      const c1: [number, number] = [num(), num()];
      const c2: [number, number] = cmd === "C" ? [num(), num()] : c1;
      const p: [number, number] = [num(), num()];
      const approx = Math.hypot(c1[0] - cur[0], c1[1] - cur[1]) + Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) + Math.hypot(p[0] - c2[0], p[1] - c2[1]);
      const n = Math.max(4, Math.ceil(approx / 2.5));
      const p0 = cur;
      for (let k = 1; k <= n; k++) {
        const t = k / n, u = 1 - t;
        const q = cmd === "C"
          ? [u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p[1]]
          : [u * u * p0[0] + 2 * u * t * c1[0] + t * t * p[0], u * u * p0[1] + 2 * u * t * c1[1] + t * t * p[1]];
        push(q as [number, number]);
      }
      cur = p;
    } else i++; // unknown token: skip
  }
  return out;
}

/** One letter: its width, the main stroke (joined letters run into each other) and the marks added after the word. */
interface Glyph { w: number; main: string; marks?: string[] }

// Small letters: start at (0, JOIN) and end at (w, JOIN).
const SMALL: Record<string, Glyph> = {
  a: { w: 40, main: "M0 76 C2 62 10 48 24 45 C14 42 8 56 10 66 C12 80 28 78 31 60 L32 45 L32 72 C33 80 36 80 40 76" },
  b: { w: 34, main: "M0 76 C8 64 18 40 20 22 C21 12 13 12 12 22 C10 40 11 62 12 78 C16 82 28 78 28 62 C28 50 22 46 20 52 C22 55 28 54 34 52" },
  c: { w: 34, main: "M0 76 C2 62 10 48 24 45 C28 44 30 48 27 50 C20 42 8 52 9 64 C10 80 24 80 34 76" },
  d: { w: 40, main: "M0 76 C2 62 10 48 24 45 C14 42 8 56 10 66 C12 80 28 78 31 60 L33 12 L33 72 C34 80 36 80 40 76" },
  e: { w: 32, main: "M0 76 C10 72 26 62 24 50 C22 42 12 44 12 56 C12 72 20 80 32 76" },
  f: { w: 34, main: "M0 76 C8 62 18 36 20 22 C21 12 13 12 12 22 L12 92 C11 100 4 98 8 88 C12 80 24 78 34 76" },
  g: { w: 40, main: "M0 76 C2 62 10 48 24 45 C14 42 8 56 10 66 C12 80 28 78 31 60 L32 45 L32 90 C32 102 16 100 18 90 C20 82 30 78 40 76" },
  h: { w: 38, main: "M0 76 C8 64 18 40 20 22 C21 12 13 12 12 22 C10 40 11 62 12 80 C14 60 22 46 28 48 C34 50 30 64 30 72 C30 80 34 80 38 76" },
  i: { w: 22, main: "M0 76 C6 68 12 56 14 46 L14 72 C15 80 18 80 22 76", marks: ["M14 32"] },
  j: { w: 30, main: "M0 76 C6 68 12 56 14 46 L14 90 C14 102 2 100 4 90 C6 82 20 78 30 76", marks: ["M14 32"] },
  k: { w: 38, main: "M0 76 C8 64 18 40 20 22 C21 12 13 12 12 22 C10 40 11 62 12 80 C14 60 22 46 29 48 C35 52 28 62 18 62 C24 64 28 72 30 76 C32 80 35 80 38 76" },
  l: { w: 26, main: "M0 76 C8 64 18 40 20 22 C21 12 13 12 12 22 C10 40 11 62 14 74 C16 80 20 80 26 76" },
  m: { w: 50, main: "M0 76 C4 66 6 52 10 46 C12 42 14 46 14 52 L14 80 L14 56 C16 46 26 42 28 52 L28 80 L28 56 C30 46 40 42 42 52 L42 72 C43 80 46 80 50 76" },
  n: { w: 38, main: "M0 76 C4 66 6 52 10 46 C12 42 14 46 14 52 L14 80 L14 56 C16 46 28 42 30 52 L30 72 C31 80 34 80 38 76" },
  o: { w: 34, main: "M0 76 C2 62 10 48 24 45 C14 42 8 56 10 66 C12 80 28 80 29 62 C30 52 26 44 24 45 C26 50 30 52 34 52" },
  p: { w: 36, main: "M0 76 C6 66 10 54 12 44 L12 98 L12 60 C14 48 30 42 30 58 C30 74 18 78 12 72 C18 76 28 78 36 76" },
  q: { w: 40, main: "M0 76 C2 62 10 48 24 45 C14 42 8 56 10 66 C12 80 28 78 31 60 L32 45 L32 94 C32 100 30 96 32 88 C34 80 36 78 40 76" },
  r: { w: 34, main: "M0 76 C4 64 10 52 14 44 C18 46 22 46 25 44 C24 52 22 60 22 72 C23 80 28 80 34 76" },
  s: { w: 30, main: "M0 76 C6 66 12 54 14 44 C18 52 24 60 22 70 C20 80 10 78 8 72 C12 78 22 80 30 76" },
  t: { w: 30, main: "M0 76 C8 64 14 44 16 24 L16 72 C17 80 22 80 30 76", marks: ["M6 40 L28 40"] },
  u: { w: 40, main: "M0 76 C4 66 8 54 10 46 L10 70 C10 80 24 80 26 66 L26 46 L26 72 C27 80 32 80 40 76" },
  v: { w: 34, main: "M0 76 C4 66 8 54 10 46 C12 60 16 76 20 78 C24 70 26 56 26 46 C28 48 30 50 34 52" },
  w: { w: 46, main: "M0 76 C4 66 8 54 10 46 L10 70 C10 80 20 80 22 68 L22 56 L22 70 C22 80 34 80 36 66 L36 46 C38 48 42 50 46 52" },
  x: { w: 34, main: "M0 76 C6 66 12 50 16 46 C20 44 22 56 22 64 C22 76 26 80 34 76", marks: ["M30 46 L10 80"] },
  y: { w: 38, main: "M0 76 C4 66 8 54 10 46 L10 70 C10 80 24 80 26 66 L26 46 L26 90 C26 102 12 100 14 90 C16 82 28 78 38 76" },
  z: { w: 34, main: "M0 76 C6 62 10 52 12 46 C18 42 26 44 26 50 C26 58 16 64 14 68 C22 66 26 72 24 84 C22 100 12 98 14 88 C16 80 26 78 34 76" },
};

// Big letters: from the ascender line to the baseline. Written on their own; a word that starts with one joins its
// first small letter from where the big letter's stroke ends (letters marked `join`).
const BIG: Record<string, Glyph> = {
  A: { w: 52, main: "M38 22 C30 10 10 20 8 46 C6 70 20 82 30 70 C38 60 40 40 40 16 L40 72 C41 80 46 80 52 76" },
  B: { w: 50, main: "M12 22 C12 14 20 10 22 16 L22 80 C18 84 10 82 12 76 M22 16 C40 8 50 20 38 42 C34 46 28 46 24 46 C46 44 50 64 40 74 C34 82 26 80 22 80" },
  C: { w: 46, main: "M38 22 C38 12 28 10 20 18 C8 30 6 58 12 70 C18 82 34 80 46 72" },
  D: { w: 52, main: "M20 14 L20 80 C14 82 8 80 10 74 C14 70 22 76 30 80 C50 82 54 40 44 24 C36 10 18 12 14 20" },
  E: { w: 46, main: "M36 20 C34 10 16 10 16 24 C16 36 30 42 30 44 C10 44 6 66 14 76 C22 84 38 80 46 72" },
  F: { w: 50, main: "M8 18 C18 10 30 18 48 12 M30 14 L30 70 C30 82 18 84 10 74", marks: ["M18 46 L40 46"] },
  G: { w: 52, main: "M40 22 C38 10 20 12 14 30 C8 52 18 78 32 64 C38 58 40 50 40 46 L40 90 C40 102 26 100 28 90 C30 82 42 78 52 76" },
  H: { w: 56, main: "M8 24 C10 14 18 10 18 20 L18 80 M40 12 L40 72 C41 80 46 80 52 76", marks: ["M10 50 C22 44 32 50 46 44"] },
  I: { w: 44, main: "M30 40 C14 46 10 30 20 20 C30 12 40 14 36 30 L28 70 C24 84 12 82 10 74" },
  J: { w: 44, main: "M14 22 C18 12 30 10 32 18 L32 90 C32 102 18 100 20 90 C22 82 34 78 44 76" },
  K: { w: 54, main: "M8 24 C10 14 18 10 18 20 L18 80 M46 16 C36 26 24 40 20 48 C30 46 36 56 38 72 C39 80 46 80 52 76" },
  L: { w: 50, main: "M26 30 C26 16 40 10 40 18 C40 30 24 40 20 60 C18 76 10 84 8 76 C8 70 18 72 26 78 C34 82 42 80 50 76" },
  M: { w: 64, main: "M8 80 C14 60 16 30 18 16 C20 10 24 12 26 20 L28 80 L30 22 C32 12 38 12 40 20 L42 72 C43 80 52 80 56 76" },
  N: { w: 52, main: "M8 80 C14 60 16 30 18 16 C20 10 24 12 26 20 L28 72 L36 22 C38 10 42 12 42 20 L42 72 C43 80 48 80 52 76" },
  O: { w: 46, main: "M30 16 C16 12 6 30 8 52 C10 78 30 84 38 66 C46 48 40 14 30 16 C26 18 26 24 34 26 C38 26 42 24 46 22" },
  P: { w: 48, main: "M20 14 L20 80 M20 16 C34 8 50 14 44 32 C40 44 28 46 20 44" },
  Q: { w: 52, main: "M28 16 C14 14 6 34 10 54 C14 74 32 80 40 62 C48 44 42 14 28 16 M24 70 C30 78 40 82 52 76" },
  R: { w: 52, main: "M20 14 L20 80 M20 16 C34 8 50 14 44 32 C40 44 28 46 20 44 C30 48 34 60 36 72 C37 80 46 80 52 76" },
  S: { w: 46, main: "M8 76 C14 50 26 24 38 14 C30 30 30 40 36 50 C44 62 38 80 24 80 C16 80 12 74 14 70 C18 78 34 80 46 76" },
  T: { w: 50, main: "M8 18 C18 10 30 18 48 12 M30 14 L30 70 C30 82 18 84 10 74" },
  U: { w: 52, main: "M8 24 C10 14 18 12 18 22 L18 64 C18 82 36 82 38 64 L38 16 L38 72 C39 80 46 80 52 76" },
  V: { w: 48, main: "M8 24 C10 14 18 12 18 22 C20 50 24 74 28 80 C34 60 38 34 40 14 C42 20 44 22 48 22" },
  W: { w: 62, main: "M8 24 C10 14 18 12 18 22 C18 50 22 74 26 80 C30 64 32 46 34 34 C36 50 40 72 44 80 C50 60 52 34 54 14 C56 20 58 22 62 22" },
  X: { w: 50, main: "M8 22 C14 12 24 14 28 28 L32 68 C34 80 42 80 50 76", marks: ["M44 18 L14 80"] },
  Y: { w: 50, main: "M8 24 C10 14 18 12 18 22 L18 50 C18 66 34 66 36 50 L36 16 L36 90 C36 102 22 100 24 90 C26 82 38 78 50 76" },
  Z: { w: 48, main: "M10 22 C18 10 36 12 36 22 C36 34 20 44 16 48 C30 46 34 58 32 74 C30 96 18 98 18 88 C18 80 34 78 48 76" },
};

/** The letters this module can draw. */
export const CURSIVE_LETTERS = [...Object.keys(BIG), ...Object.keys(SMALL)];

const shift = (s: Pt[], dx: number): Pt[] => s.map(([x, y]) => [r1(x + dx), y] as Pt);
/** Split path data at each M (a glyph's main stroke may lift the pen once, e.g. B, F, H). */
const pieces = (d: string) => d.split(/(?=M)/).map((x) => x.trim()).filter(Boolean);

/** What can be written: a letter, a short word, or a short sentence of words (no punctuation), at most 16 characters. */
export const CURSIVE_TEXT = /^(?=.{1,16}$)[A-Za-z]+( [A-Za-z]+)*$/;
/** The gap between the words of a sentence. */
const SPACE = 18;

/**
 * The strokes of a cursive letter, a short word or a short sentence. A letter whose stroke ends on the joining
 * height runs into the next small letter, so a word is written in one stroke; a pen lift inside a letter (the second
 * part of B, H, K …) is a stroke of its own. The marks (dots and crosses) follow the word, in writing order.
 */
export function cursiveStrokes(text: string): Stroke[] {
  if (!CURSIVE_TEXT.test(text)) throw new Error(`No cursive strokes for ${text}`);
  const out: Pt[][] = [];
  const marks: Pt[][] = [];
  let x = 0;
  let run: Pt[] | null = null; // the stroke the next small letter joins onto
  for (const ch of text) {
    if (ch === " ") { x += SPACE; run = null; continue; } // a new word: the pen lifts
    const big = ch !== ch.toLowerCase();
    const g = (big ? BIG : SMALL)[ch];
    if (!g) throw new Error(`No cursive strokes for ${ch}`);
    pieces(g.main).map((p) => shift(sampleSvg(p), x)).forEach((piece, k) => {
      if (k === 0 && !big && run) {
        // after a letter that ends high (b, o, v, w) the next one starts from the middle line, not from below
        const high = run[run.length - 1][1] < JOIN - 10;
        const from = high ? Math.max(1, piece.findIndex((p) => p[1] <= CURSIVE_LINES.mid + 6)) : 1;
        run.push(...piece.slice(from));
      }
      else { out.push(piece); }
    });
    const last = out[out.length - 1];
    const end = last[last.length - 1];
    run = end[0] >= x + g.w - 3 && (Math.abs(end[1] - JOIN) < 3 || (!big && end[1] < JOIN - 10)) ? last : null;
    (g.marks ?? []).forEach((m) => marks.push(shift(sampleSvg(m), x)));
    x += g.w;
  }
  return [...out, ...marks];
}

/** One cursive letter (a big letter alone, or a small letter with its lead-in and tail). */
export const cursiveLetter = (ch: string): Stroke[] => cursiveStrokes(ch);
