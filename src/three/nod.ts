// A small, real 3D head nod laid over whatever clip is playing: the head bone dips twice and comes back (about half a
// second). Used for a right answer ("yes, that's it") where the GLBs have no nod clip of their own. Applied after the
// mixer has posed the skeleton each frame, so it adds to the clip instead of replacing it.
import type { Object3D } from "three";

export const NOD_SECONDS = 0.55;
/** How far the head dips (radians) at time t of the nod: two dips, the second smaller, then still. */
export function nodAngle(t: number): number {
  if (t <= 0 || t >= NOD_SECONDS) return 0;
  const p = t / NOD_SECONDS;
  return Math.sin(p * Math.PI * 2) ** 2 * 0.22 * (1 - p * 0.55);
}

export class Nodder {
  private head: Object3D | null;
  private t = -1;
  constructor(root: Object3D) {
    this.head = root.getObjectByName("mixamorig:Head") ?? root.getObjectByName("mixamorigHead") ?? root.getObjectByName("mixamorig:Neck") ?? null;
  }
  /** Start a nod now (a nod already running starts again). */
  nod() { if (this.head) this.t = 0; }
  /** Call after mixer.update(dt). */
  update(dt: number) {
    if (!this.head || this.t < 0) return;
    this.t += dt;
    if (this.t >= NOD_SECONDS) { this.t = -1; return; }
    this.head.rotation.x += nodAngle(this.t);
  }
  get active() { return this.t >= 0; }
}
