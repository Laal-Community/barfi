// The pre-rendered tutor Barfi, pure rules (no DOM; tested in renderedRig.test.ts): which rendered clip each avatar
// state plays, which video frame is on screen, and how the lip-sync weights pick the rendered mouth sprites.
//
// The clips (public/3d/tutor/render/, made by art3d/tutor/render/ in Blender from barfi.glb and his own face
// textures) are short seamless loops on the stage's background colour:
//   idle      idle_1, smiling, one blink
//   listening idle_2 with an attentive head tilt and perked ears, neutral face
//   thinking  think_1 (the resting paw moved off his belly: it sank into him) looking up and aside, neutral face
//   talking   encourage_3, his resting smile; the mouth comes from sprites drawn over it, frame by frame
// For every frame of the talking loop each mouth shape was rendered as a small crop of the same frame (same light,
// same pose), so a sprite laid at that frame's position is that frame with another mouth.
import type { Viseme, VisemeWeights } from "../types";
import type { AvatarState } from "./faceRig";

export type RenderedClip = "idle" | "listening" | "thinking" | "talking";
export const RENDERED_CLIPS: readonly RenderedClip[] = ["idle", "listening", "thinking", "talking"];

/** The clip for a state. Speaking plays the talking loop only while the voice is actually talking (`talking`),
 *  so pauses between replies settle back to idle. */
export function clipFor(state: AvatarState, talking: boolean): RenderedClip {
  if (state === "speaking") return talking ? "talking" : "idle";
  if (state === "listening") return "listening";
  if (state === "thinking") return "thinking";
  return "idle";
}

/** Crossfade between clips (ms). */
export const RENDERED_FADE_MS = 260;
/** How long the voice must be quiet in the speaking state before he settles to idle (ms). */
export const TALK_HOLD_MS = 700;

export interface MouthMeta {
  fps: number; frames: number; res: number;
  /** Sprite size (px in the res×res video) and columns per sheet. */
  w: number; h: number; cols: number;
  /** Sheets: public/3d/tutor/render/barfi-mouth-<shape>.webp. */
  shapes: string[];
  /** Top-left of the sprite in the video for every frame. */
  xy: [number, number][];
  /** Viseme → shape (null: his own resting mouth, no sprite). */
  visemes: Record<Viseme, string | null>;
}

/** The video frame on screen for a media time (seconds) in a loop of `frames`. */
export function frameAt(mediaTime: number, fps: number, frames: number): number {
  if (!(frames > 0) || !Number.isFinite(mediaTime)) return 0;
  const f = Math.floor(mediaTime * fps + 0.5) % frames;
  return f < 0 ? f + frames : f;
}

export interface MouthDraw {
  /** Shape indices into meta.shapes to draw (a under b), -1 for none. */
  a: number; b: number;
  /** Opacity of a and of b over his resting mouth. */
  alphaA: number; alphaB: number;
}
export const NO_MOUTH: MouthDraw = { a: -1, b: -1, alphaA: 0, alphaB: 0 };

/**
 * The two heaviest mouth shapes of a viseme blend (visemes that share a rendered shape add up). "sil" is his resting
 * mouth, already in the video: as its weight grows the sprites fade out, so speech starts and ends on his smile.
 */
export function mouthDraw(w: VisemeWeights | null | undefined, meta: Pick<MouthMeta, "shapes" | "visemes">): MouthDraw {
  if (!w) return NO_MOUTH;
  const by = new Map<number, number>();
  let talk = 0;
  for (const [v, x] of Object.entries(w) as [Viseme, number][]) {
    if (!(x > 0)) continue;
    const shape = meta.visemes[v];
    if (!shape) continue;
    const i = meta.shapes.indexOf(shape);
    if (i < 0) continue;
    by.set(i, (by.get(i) ?? 0) + x);
    talk += x;
  }
  if (talk <= 0) return NO_MOUTH;
  const amount = Math.max(0, Math.min(1, 1 - (w.sil ?? 0)));
  if (amount < 0.02) return NO_MOUTH;
  const top = [...by.entries()].sort((p, q) => q[1] - p[1]);
  const [ia, xa] = top[0];
  const [ib, xb] = top[1] ?? [-1, 0];
  const mix = xa + xb > 0 ? xb / (xa + xb) : 0;
  // b is drawn over a: a at full amount, b at its share, which reads as a blend of the two
  return { a: ia, b: mix > 0.02 ? ib : -1, alphaA: amount, alphaB: mix > 0.02 ? amount * mix : 0 };
}

/** Where a frame's sprite sits in its sheet (px). */
export function spriteCell(frame: number, meta: Pick<MouthMeta, "w" | "h" | "cols">): [number, number] {
  return [(frame % meta.cols) * meta.w, Math.floor(frame / meta.cols) * meta.h];
}
