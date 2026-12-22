// A rigged character placed INSIDE a scenery scene drawn by the shared renderer (hub.ts): Barfi standing in the Home
// diorama, or on the mountain trail. Same model, clips and faces as a CharacterStage (characterScene.ts), but no
// renderer of its own: it is one more object in a bigger scene. Normalised to stand on y = 0, one unit tall, facing +z.
import { AnimationMixer, Box3, Group, LoopOnce, LoopRepeat, Vector3, type AnimationAction, type WebGLRenderer } from "three";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import { FaceController } from "./faceController";
import { dressBarfi, type Dressed } from "./outfit3d";
import { parseCharacter } from "./characterScene";
import { nextClip, type Mood } from "./moods";
import { loops } from "./moments";
import { Nodder } from "./nod";
import { loadGlb } from "./support";
import type { CharacterId } from "./CharacterStage";

export interface HubCharacter {
  root: Group;
  /** Resolves when the face textures are in (draw a still scene again then). */
  ready: Promise<void>;
  play(mood: Mood, loop?: boolean): void;
  nod(): void;
  update(dt: number): void;
  dispose(): void;
}

/** Loads the character (the GLB is shared with every other stage) and returns it ready to add to a scene. */
export async function hubCharacter(who: CharacterId, renderer: WebGLRenderer, opts: { lowEnd: boolean; calm: boolean; outfit?: readonly string[] }): Promise<HubCharacter | null> {
  const glb = await loadGlb(who);
  if (!glb) return null;
  const gltf = await parseCharacter(who, glb);
  const model = cloneRig(gltf.scene);
  const mixer = new AnimationMixer(model);
  // measure in the first frame of idle (the bind pose is a T-pose)
  const rest = gltf.animations.find((c) => /^idle/.test(c.name)) ?? gltf.animations[0];
  if (rest) { mixer.clipAction(rest).play(); mixer.update(0); }
  model.updateMatrixWorld(true);
  const box = new Box3().setFromObject(model, true);
  if (rest) mixer.stopAllAction();
  const dressed: Dressed | null = who === "barfi" && opts.outfit?.length ? dressBarfi(model, opts.outfit) : null;
  const size = box.getSize(new Vector3()), c = box.getCenter(new Vector3());
  const k = 1 / Math.max(0.001, size.y);
  model.position.set(-c.x, -box.min.y, -c.z);
  const root = new Group();
  root.add(model);
  root.scale.setScalar(k);

  const faces = new FaceController(model, renderer, who, { lowMemory: opts.lowEnd, paint: dressed?.paint });
  const nodder = new Nodder(model);
  const byName = new Map(gltf.animations.map((a) => [a.name, a]));
  const idles = gltf.animations.filter((a) => /^idle_/.test(a.name));
  let current: AnimationAction | null = null;
  mixer.addEventListener("finished", (e) => {
    const done = (e as unknown as { action: AnimationAction }).action;
    if (done !== current || !idles.length) return;
    const idle = mixer.clipAction(idles[Math.floor(Math.random() * idles.length)]);
    idle.reset(); idle.setLoop(LoopRepeat, Infinity); idle.play();
    done.crossFadeTo(idle, 0.4, false);
    current = idle;
    faces.follow(idle);
  });
  const play = (mood: Mood, loop = loops(mood)) => {
    const pick = nextClip(who, gltf.animations.map((a) => a.name), mood);
    const clip = pick && byName.get(pick.clip);
    if (!clip) return;
    const next = mixer.clipAction(clip);
    next.reset();
    next.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.timeScale = opts.calm ? 0.8 : 1;
    next.play();
    if (current && current !== next) current.crossFadeTo(next, 0.25, false);
    current = next;
    faces.follow(next);
  };
  play("idle", true);
  mixer.update(0);
  return {
    root,
    ready: faces.ready,
    play,
    nod: () => nodder.nod(),
    update(dt) { mixer.update(dt); nodder.update(dt); faces.update(); },
    dispose() {
      faces.dispose();
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      dressed?.dispose();
      root.removeFromParent();
    },
  };
}
