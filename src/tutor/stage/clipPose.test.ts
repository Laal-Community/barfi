// Offsets added on top of a clip must not pile up when the clip holds a bone still (the tutor's 'rippling face').
import { describe, expect, it } from "vitest";
import { AnimationClip, AnimationMixer, Bone, Group, QuaternionKeyframeTrack } from "three";
import { clipPose } from "./clipPose";

function rig() {
  const root = new Group();
  const head = new Bone(); head.name = "Head";
  root.add(head);
  // a clip that holds the head still (identity rotation the whole time)
  const clip = new AnimationClip("idle_1", 3, [new QuaternionKeyframeTrack("Head.quaternion", [0, 3], [0, 0, 0, 1, 0, 0, 0, 1])]);
  const mixer = new AnimationMixer(root);
  mixer.clipAction(clip).play();
  return { head, mixer };
}

describe("clipPose", () => {
  it("without it the mixer leaves a still bone alone and the offset grows every frame", () => {
    const { head, mixer } = rig();
    for (let i = 0; i < 30; i++) { mixer.update(1 / 60); head.rotation.y += 0.02; }
    expect(head.rotation.y).toBeGreaterThan(0.5); // the bug: 30 frames of 0.02 piled up
  });

  it("with it each frame starts from the clip pose, so the offset stays what this frame adds", () => {
    const { head, mixer } = rig();
    const pose = clipPose([head, null]);
    for (let i = 0; i < 30; i++) { pose.restore(); mixer.update(1 / 60); pose.save(); head.rotation.y += 0.02; }
    expect(head.rotation.y).toBeCloseTo(0.02, 5);
  });
});
