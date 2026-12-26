// The tutor's 3D Barfi, pure rules (no three.js, no DOM; tested in faceRig.test.ts): which face, clip and head pose
// each state and expression gets, how the lip-sync weights drive his mouth layer and his jaw morph targets, when he
// blinks, and his idle head motion.
//
// How his face works (built by art3d/tutor/): Barfi's face is painted into his body texture. The tutor shows
//   * a BASE face (a whole texture: smile, neutral, confused, grin), crossfaded when the expression changes;
//   * a MOUTH layer over it while he speaks: one of 15 drawn mouths per viseme (public/3d/tutor/barfi-mouths.png),
//     two blended at a time, laid into the atlas regions the mouth covers (barfiFaceLayers.json);
//   * an EYES layer for blinks (closed eyes over any base face: public/3d/tutor/barfi-eyes.png);
//   * jaw / lip MORPH TARGETS in barfi.glb (viseme_PP ... viseme_U) that move the geometry with the same weights.
import type { Viseme, VisemeWeights, Mood } from "../types";
import { VISEMES } from "../types";
import layers from "./barfiFaceLayers.json";

export type AvatarState = "idle" | "listening" | "thinking" | "speaking";
export type Expression = "neutral" | "happy" | "encouraging" | "confused" | "thinking" | "listening";
export const EXPRESSIONS: readonly Expression[] = ["neutral", "happy", "encouraging", "confused", "thinking", "listening"];

/** The conversation's mood (contract) as an expression. */
export function expressionForMood(m: Mood | null | undefined): Expression {
  return m === "happy" ? "happy" : m === "encourage" ? "encouraging" : m === "confused" ? "confused" : m === "thinking" ? "thinking" : "neutral";
}

/** The expression a state shows when the caller asks for none: listening and thinking have their own faces. */
export function expressionFor(state: AvatarState, asked?: Expression | null): Expression {
  if (state === "listening") return asked === "happy" || asked === "encouraging" ? asked : "listening";
  if (state === "thinking") return asked === "confused" ? "confused" : "thinking";
  return asked ?? (state === "idle" ? "happy" : "neutral");
}

export interface Look {
  /** Base face texture (public/3d/faces/barfi-face-<face>.jpg). */
  face: "smile" | "neutral" | "confused" | "grin";
  /** Clip family to loop (clips in barfi.glb are <family>_1..3). */
  loop: "idle" | "think";
  /** A clip played once when the expression starts, then back to the loop. */
  enter?: "encourage" | "cheer" | "surprised" | "happy";
  /** Head pose added on top of the clip (radians): pitch (down +), yaw (his left +), roll (tilt). */
  head: { pitch: number; yaw: number; roll: number };
  /** Ears: 1 perked up and forward (listening), 0 resting, negative a little back (unsure). */
  ears: number;
  /** Clip speed (calmer while listening). */
  speed: number;
}

export const LOOKS: Readonly<Record<Expression, Look>> = {
  neutral: { face: "smile", loop: "idle", head: { pitch: 0, yaw: 0, roll: 0 }, ears: 0, speed: 1 },
  happy: { face: "smile", loop: "idle", enter: "cheer", head: { pitch: -0.04, yaw: 0, roll: 0.03 }, ears: 0.4, speed: 1.05 },
  encouraging: { face: "smile", loop: "idle", enter: "encourage", head: { pitch: 0.05, yaw: 0, roll: -0.06 }, ears: 0.3, speed: 1 },
  confused: { face: "confused", loop: "think", head: { pitch: 0.02, yaw: -0.1, roll: 0.16 }, ears: -0.4, speed: 0.9 },
  thinking: { face: "neutral", loop: "think", head: { pitch: -0.1, yaw: 0.16, roll: 0.05 }, ears: 0, speed: 0.9 },
  listening: { face: "neutral", loop: "idle", head: { pitch: 0.06, yaw: -0.05, roll: -0.12 }, ears: 1, speed: 0.75 },
};

/** Body clip family for the avatar state, from Barfi's own hand-made clips (retargeted clips deformed his mesh):
 *  encourage_* while speaking, idle_* while listening, think_* while thinking; otherwise the look's own loop.
 *  Crossfade between them is CLIP_FADE_S. */
export function loopFor(state: AvatarState, look: Look): string {
  if (state === "speaking") return "encourage";
  if (state === "listening") return "idle";
  if (state === "thinking") return "think";
  return look.loop;
}
export const CLIP_FADE_S = 0.3;

/** Clip families whose hands come up near his head (encourage_* gestures, cheer_* arms up). While one plays, the head
 *  pose the tutor adds on top of the clip is scaled by ARM_CLIP_HEAD_SCALE: measured on barfi.glb, the confused tilt
 *  (roll 0.16, yaw -0.1) plus speaking motion put encourage_3's hand inside his head (t = 2.7 s); scaled, every clip
 *  keeps the hand outside the head's outer radius. */
export const ARM_CLIPS: readonly string[] = ["encourage", "cheer"];
export const ARM_CLIP_HEAD_SCALE = 0.6;
/** How much of the added head pose a clip allows (1, or ARM_CLIP_HEAD_SCALE for clips that raise the hands). */
export const headScaleFor = (clipName: string | null | undefined) =>
  clipName && ARM_CLIPS.some((f) => clipName.startsWith(`${f}_`)) ? ARM_CLIP_HEAD_SCALE : 1;

/** The faces the tutor stage loads (the base faces of every look). */
export const TUTOR_FACES = [...new Set(Object.values(LOOKS).map((l) => l.face))] as const;

// ---------------------------------------------------------------------------------------------------------------
// The face layers (generated by art3d/tutor/build_face.py)

export interface LayerRect { atlas: [number, number, number, number]; strip: [number, number] }
export interface Layer { file: string; size: [number, number]; cell: number; slots: string[]; rects: LayerRect[] }
export interface FaceLayers { atlas: number; mouth: Layer; eyes: Layer }
export const FACE_LAYERS = layers as unknown as FaceLayers;

/** The mouth cell of each viseme in barfi-mouths.png. */
export const MOUTH_SLOT: Readonly<Record<Viseme, number>> = Object.fromEntries(VISEMES.map((v) => [v, Math.max(0, FACE_LAYERS.mouth.slots.indexOf(v))])) as Record<Viseme, number>;

export interface MouthMix {
  /** Cells to blend (a, b) and how much of b (0..1). */
  a: number; b: number; mix: number;
  /** How much the mouth layer covers the base face's own mouth (0 = his resting mouth, fully his base face). */
  amount: number;
}

/**
 * The two heaviest visemes of a blend as mouth cells. "sil" is his resting mouth: as its weight grows the mouth layer
 * fades out and the base face's own mouth (a smile, a frown) shows, so speech starts and ends on his expression.
 */
export function mouthMix(w: VisemeWeights): MouthMix {
  const entries = (Object.entries(w) as [Viseme, number][]).filter(([, x]) => x > 0).sort((p, q) => q[1] - p[1]);
  const sil = w.sil ?? 0;
  const talk = entries.filter(([v]) => v !== "sil");
  if (!talk.length) return { a: MOUTH_SLOT.sil, b: MOUTH_SLOT.sil, mix: 0, amount: 0 };
  const [va, xa] = talk[0];
  const [vb, xb] = talk[1] ?? ["sil", 0];
  // a second shape with real weight blends in; the "sil" share fades the whole layer instead
  const pair = xa + xb;
  const mix = pair > 0 ? xb / pair : 0;
  return { a: MOUTH_SLOT[va], b: MOUTH_SLOT[vb as Viseme], mix, amount: Math.max(0, Math.min(1, 1 - sil)) };
}

/** Morph target name of a viseme in barfi.glb (no target for "sil": the rest pose). */
export const morphName = (v: Viseme) => `viseme_${v}`;

/** Morph influences for a blend, by target index (missing targets skipped). `scale` damps it (reduced motion). */
export function morphInfluences(w: VisemeWeights, dict: Readonly<Record<string, number>>, out: number[], scale = 1): number[] {
  out.fill(0);
  for (const [v, x] of Object.entries(w) as [Viseme, number][]) {
    const i = dict[morphName(v)];
    if (i !== undefined && x > 0) out[i] = x * scale;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Blinks

export const BLINK_S = 0.15;
/**
 * When he blinks: every 2.5–5.5 s (a random draw), sometimes twice in a row, a little more often while listening
 * (attentive) and never in the middle of a wide-open vowel (the caller passes `open`). `rand` is injectable for tests.
 */
export class BlinkClock {
  private next: number;
  private start = -1;
  private double = false;
  constructor(private rand: () => number = Math.random, t0 = 0) { this.next = t0 + 1 + rand() * 2; }
  /** How closed the eyes are now (0 open .. 1 closed). */
  update(t: number, opts: { listening?: boolean; open?: number } = {}): number {
    if (this.start < 0 && t >= this.next && (opts.open ?? 0) < 0.7) {
      this.start = t;
      this.double = this.rand() < 0.18;
    }
    if (this.start < 0) return 0;
    const k = (t - this.start) / BLINK_S;
    if (k >= 1) {
      if (this.double) { this.double = false; this.start = t + 0.08; return 0; }
      this.start = -1;
      const gap = (opts.listening ? 2.2 : 2.5) + this.rand() * 3;
      this.next = t + gap;
      return 0;
    }
    if (k < 0) return 0;
    // fast close, a touch slower open
    return k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Head motion on top of the clip

export interface HeadPose { pitch: number; yaw: number; roll: number }

/**
 * A living head: slow breathing sway always; while speaking small nods that follow the jaw (`open`) and a slow
 * drift; while listening a still, attentive tilt with a little nod now and then. Radians, added to the clip's pose.
 */
export function headMotion(t: number, state: AvatarState, open: number, calm = false): HeadPose {
  const k = calm ? 0.4 : 1;
  const sway = { pitch: Math.sin(t * 0.9) * 0.012, yaw: Math.sin(t * 0.37) * 0.03, roll: Math.sin(t * 0.53 + 1) * 0.015 };
  if (state === "speaking") {
    return { pitch: (sway.pitch + open * 0.045 + Math.sin(t * 2.1) * 0.01) * k, yaw: (sway.yaw + Math.sin(t * 0.8) * 0.035) * k, roll: (sway.roll + Math.sin(t * 0.6) * 0.02) * k };
  }
  if (state === "listening") {
    const nod = Math.max(0, Math.sin(t * 0.7)) ** 12 * 0.06;   // a small "mm-hm" nod every ~9 s
    return { pitch: (sway.pitch * 0.5 + nod) * k, yaw: sway.yaw * 0.4 * k, roll: sway.roll * 0.5 * k };
  }
  if (state === "thinking") return { pitch: sway.pitch * k, yaw: (sway.yaw + Math.sin(t * 0.25) * 0.05) * k, roll: sway.roll * k };
  return { pitch: sway.pitch * k, yaw: sway.yaw * k, roll: sway.roll * k };
}

/** Moves `cur` toward `target` with a time constant of `tau` seconds (frame-rate independent). */
export const approach = (cur: number, target: number, dt: number, tau: number) => cur + (target - cur) * (1 - Math.exp(-dt / Math.max(1e-3, tau)));
