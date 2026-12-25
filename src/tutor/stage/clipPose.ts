// Posing bones on top of an AnimationMixer clip without the offsets piling up.
//
// AnimationMixer only writes a bone when the clip's value CHANGED since its last write (three's PropertyMixer.apply
// compares against the value it wrote last). A bone the clip holds still (Barfi's idle keeps the head, neck and ears
// nearly constant) is then left alone, so an offset added to it last frame stays and the next frame adds another: the
// head and ears wander further every frame. That warped the tutor's face ("rippling face") and turned his head into
// his raised hand. A ClipPose remembers each bone's clip pose: restore() before mixer.update(), save() right after,
// then add this frame's offsets.
import type { Object3D, Quaternion } from "three";

export interface ClipPose {
  /** Put every bone back to its clip pose of the last frame (call before mixer.update). */
  restore(): void;
  /** Remember the clip pose the mixer just left (call right after mixer.update, before adding offsets). */
  save(): void;
}

export function clipPose(bones: readonly (Object3D | null | undefined)[]): ClipPose {
  const list = bones.filter((b): b is Object3D => !!b);
  const saved: Quaternion[] = list.map((b) => b.quaternion.clone());
  return {
    restore: () => list.forEach((b, i) => b.quaternion.copy(saved[i])),
    save: () => list.forEach((b, i) => saved[i].copy(b.quaternion)),
  };
}
