// The tutor's 3D Barfi (three.js; loaded lazily with the 3D chunk): his rigged GLB framed head-and-shoulders,
// playing idle / think clips, with
//   * lip sync: each frame the LipFrame's viseme weights set the mouth layer (two of 15 drawn mouths blended in the
//     face texture's mouth regions) and the jaw/lip morph targets (viseme_* in barfi.glb);
//   * blinks (closed-eyes layer over any face), expression faces crossfaded (smile, neutral, confused),
//   * head motion on top of the clip (attentive tilt while listening, nods that follow the jaw while speaking) and
//     ears that perk up while he listens.
// All of it is one material patch (onBeforeCompile) of his own standard material: a few extra texture reads in the
// face only, no new passes. The loop runs only while the stage is visible (setRunning).
import {
  AnimationMixer, Box3, DirectionalLight, HemisphereLight, LoopOnce, LoopRepeat, MeshStandardMaterial, PerspectiveCamera,
  Scene, SRGBColorSpace, TextureLoader, Vector2, Vector3, Vector4, WebGLRenderer,
  type AnimationAction, type Object3D, type SkinnedMesh, type Texture,
} from "three";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import { parseCharacter } from "../../three/characterScene";
import { assetUrl, faceFileUrl } from "../../three/support";
import { clipPose } from "./clipPose";
import type { LipFrame } from "../types";
import {
  BlinkClock, CLIP_FADE_S, FACE_LAYERS, headScaleFor, LOOKS, loopFor, TUTOR_FACES, approach, expressionFor, headMotion, morphInfluences, mouthMix,
  type AvatarState, type Expression, type Layer, type Look,
} from "./faceRig";

export interface TutorSceneOptions {
  dpr: number;
  /** Reduced motion: smaller head motion, no entrance clips. Lip sync still plays (it carries meaning). */
  calm: boolean;
  /** Cheap phone: no antialiasing. */
  lowEnd: boolean;
  /** The browser took the WebGL context away. */
  onLost?: () => void;
  /** The dominant mouth shape changed (for data-viseme on the stage element: tests, debugging). */
  onViseme?: (v: string) => void;
}

export interface TutorSceneHandle {
  setState(state: AvatarState, expression?: Expression | null): void;
  /** Called every frame for the mouth (LipSyncService.frame). */
  setLip(source: (() => LipFrame) | null): void;
  setRunning(on: boolean): void;
  /** Draw one frame now (also when paused): tests and screenshots. */
  renderOnce(): void;
  /** Tests: what the face shows now. */
  debug(): { state: AvatarState; expression: Expression; face: string; mouth: ReturnType<typeof mouthMix>; blink: number; morphs: number };
  dispose(): void;
}

const SILENT_FRAME: LipFrame = { weights: { sil: 1 }, viseme: "sil", open: 0 };

/** Uniforms of the face patch. */
interface FaceUniforms {
  [k: string]: { value: unknown };
  tFacePrev: { value: Texture | null }; uFaceMix: { value: number };
  tMouth: { value: Texture | null }; uMouthA: { value: number }; uMouthB: { value: number }; uMouthMix: { value: number }; uMouthAmt: { value: number };
  tEyes: { value: Texture | null }; uEyeAmt: { value: number };
  uMouthRect: { value: Vector4[] }; uMouthOrg: { value: Vector2[] }; uMouthStrip: { value: Vector4 };
  uEyeRect: { value: Vector4[] }; uEyeOrg: { value: Vector2[] }; uEyeStrip: { value: Vector4 };
}

const rectUniforms = (layer: Layer, atlas: number) => ({
  rects: layer.rects.map((r) => new Vector4(r.atlas[0] / atlas, r.atlas[1] / atlas, r.atlas[2] / atlas, r.atlas[3] / atlas)),
  orgs: layer.rects.map((r) => new Vector2(r.strip[0], r.strip[1])),
  // strip size (px) and cell width (px), and the atlas size (px)
  strip: new Vector4(layer.size[0], layer.size[1], layer.cell, atlas),
});

/** GLSL: sample a layer cell for an atlas uv (returns rgba, alpha 0 outside the layer's rects). */
const layerFn = (name: string, n: number) => /* glsl */ `
vec4 ${name}Sample(sampler2D tex, vec2 uv, vec2 duvx, vec2 duvy, float slot) {
  // explicit gradients (taken by the caller outside any branch): an implicit-derivative read inside this loop's
  // non-uniform branch has undefined derivatives, which picks a wrong mip at the rect seams on some GPUs
  vec2 g = u${name}Strip.w / u${name}Strip.xy;
  for (int k = 0; k < ${n}; k++) {
    vec4 r = u${name}Rect[k];
    if (uv.x >= r.x && uv.y >= r.y && uv.x < r.z && uv.y < r.w) {
      vec2 px = (uv - r.xy) * u${name}Strip.w + u${name}Org[k] + vec2(slot * u${name}Strip.z, 0.0);
      return textureGrad(tex, px / u${name}Strip.xy, duvx * g, duvy * g);
    }
  }
  return vec4(0.0);
}`;

function patchFace(mat: MeshStandardMaterial, u: FaceUniforms) {
  const nm = FACE_LAYERS.mouth.rects.length, ne = FACE_LAYERS.eyes.rects.length;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>
uniform sampler2D tFacePrev; uniform float uFaceMix;
uniform sampler2D tMouth; uniform float uMouthA; uniform float uMouthB; uniform float uMouthMix; uniform float uMouthAmt;
uniform sampler2D tEyes; uniform float uEyeAmt;
uniform vec4 uMouthRect[${nm}]; uniform vec2 uMouthOrg[${nm}]; uniform vec4 uMouthStrip;
uniform vec4 uEyeRect[${ne}]; uniform vec2 uEyeOrg[${ne}]; uniform vec4 uEyeStrip;
${layerFn("Mouth", nm)}
${layerFn("Eye", ne)}`)
      .replace("#include <map_fragment>", /* glsl */ `
#ifdef USE_MAP
  vec2 faceDx = dFdx(vMapUv), faceDy = dFdy(vMapUv);
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  if (uFaceMix < 0.999) sampledDiffuseColor = mix(textureGrad(tFacePrev, vMapUv, faceDx, faceDy), sampledDiffuseColor, uFaceMix);
  if (uMouthAmt > 0.002) {
    vec4 ma = MouthSample(tMouth, vMapUv, faceDx, faceDy, uMouthA);
    if (ma.a > 0.0) {
      vec4 mb = uMouthMix > 0.002 ? MouthSample(tMouth, vMapUv, faceDx, faceDy, uMouthB) : ma;
      vec4 m = mix(ma, mb, uMouthMix);
      sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, m.rgb, m.a * uMouthAmt);
    }
  }
  if (uEyeAmt > 0.002) {
    vec4 e = EyeSample(tEyes, vMapUv, faceDx, faceDy, 0.0);
    sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, e.rgb, e.a * uEyeAmt);
  }
  diffuseColor *= sampledDiffuseColor;
#endif`);
  };
  mat.customProgramCacheKey = () => `barfi-tutor-face-${nm}-${ne}`;
  mat.needsUpdate = true;
}

export async function createTutorScene(host: HTMLElement, glb: ArrayBuffer, opts: TutorSceneOptions): Promise<TutorSceneHandle> {
  const gltf = await parseCharacter("barfi", glb);
  const renderer = new WebGLRenderer({ alpha: true, antialias: !opts.lowEnd, powerPreference: "low-power" });
  renderer.setPixelRatio(opts.dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = "tutor-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); opts.onLost?.(); });

  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0xb8c4d8, 2.2));
  const sun = new DirectionalLight(0xffffff, 2.0);
  sun.position.set(1.5, 3, 4);
  scene.add(sun);
  const model: Object3D = cloneRig(gltf.scene);
  scene.add(model);

  // his body mesh: own material copy (the face patch must not reach other stages) and its morph targets
  let body: SkinnedMesh | null = null;
  model.traverse((o) => { const m = o as SkinnedMesh; if (m.isSkinnedMesh && !body) body = m; });
  if (!body) throw new Error("tutor: no skinned mesh");
  const mesh = body as SkinnedMesh;
  const baseMat = mesh.material as MeshStandardMaterial;
  const mat = baseMat.clone();
  mesh.material = mat;
  const morphDict = mesh.morphTargetDictionary ?? {};
  const influences = mesh.morphTargetInfluences ?? [];

  const loader = new TextureLoader();
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  if (baseMat.map) baseMat.map.anisotropy = aniso;
  const like = (t: Texture) => {
    t.flipY = false; t.colorSpace = SRGBColorSpace;
    const ref = baseMat.map;
    if (ref) { t.wrapS = ref.wrapS; t.wrapT = ref.wrapT; t.magFilter = ref.magFilter; t.minFilter = ref.minFilter; t.channel = ref.channel; }
    t.generateMipmaps = true; t.anisotropy = aniso;
    return t;
  };
  const load = (url: string) => loader.loadAsync(url).then(like);
  const mouthR = rectUniforms(FACE_LAYERS.mouth, FACE_LAYERS.atlas), eyeR = rectUniforms(FACE_LAYERS.eyes, FACE_LAYERS.atlas);
  const u: FaceUniforms = {
    tFacePrev: { value: baseMat.map }, uFaceMix: { value: 1 },
    tMouth: { value: null }, uMouthA: { value: 0 }, uMouthB: { value: 0 }, uMouthMix: { value: 0 }, uMouthAmt: { value: 0 },
    tEyes: { value: null }, uEyeAmt: { value: 0 },
    uMouthRect: { value: mouthR.rects }, uMouthOrg: { value: mouthR.orgs }, uMouthStrip: { value: mouthR.strip },
    uEyeRect: { value: eyeR.rects }, uEyeOrg: { value: eyeR.orgs }, uEyeStrip: { value: eyeR.strip },
  };
  patchFace(mat, u);

  const faces = new Map<string, Texture>();
  const [mouthTex, eyeTex] = await Promise.all([
    load(assetUrl(`3d/tutor/${FACE_LAYERS.mouth.file}`)),
    load(assetUrl(`3d/tutor/${FACE_LAYERS.eyes.file}`)),
    ...TUTOR_FACES.map((f) => load(faceFileUrl(`barfi-face-${f}.jpg`)).then((t) => { faces.set(f, t); renderer.initTexture(t); }).catch(() => undefined)),
  ]);
  u.tMouth.value = mouthTex; u.tEyes.value = eyeTex;

  // --- framing: head and shoulders, from the first frame of idle ---
  const mixer = new AnimationMixer(model);
  // Clips whose hand or paw passes through his head or body (frame audit in art3d/tutor/render/README) are never
  // played by the tutor; a family with no clean clip falls back to idle.
  const CLIPPING = new Set(["encourage_1", "encourage_2", "think_2", "think_3", "cheer_1", "cheer_2", "cheer_3", "idle_3", "wave_1", "celebrate_1", "clap_1"]);
  const family = (f: string) => {
    const clean = gltf.animations.filter((c) => c.name.startsWith(`${f}_`) && !CLIPPING.has(c.name));
    return clean.length ? clean : gltf.animations.filter((c) => c.name === "idle_1" || c.name === "idle_2");
  };
  const rest = family("idle")[0] ?? gltf.animations[0];
  if (rest) { mixer.clipAction(rest).play(); mixer.update(0); }
  model.updateMatrixWorld(true);
  const box = new Box3().setFromObject(model, true);
  if (rest) mixer.stopAllAction();
  const size = box.getSize(new Vector3()), center = box.getCenter(new Vector3());
  const head = model.getObjectByName("mixamorig:Head") ?? model.getObjectByName("mixamorigHead") ?? null;
  const neck = model.getObjectByName("mixamorig:Neck") ?? model.getObjectByName("mixamorigNeck") ?? null;
  const ears = [model.getObjectByName("mixamorigLeftEar") ?? model.getObjectByName("mixamorig:LeftEar"), model.getObjectByName("mixamorigRightEar") ?? model.getObjectByName("mixamorig:RightEar")];
  // the bones posed on top of the clip start each frame from the clip's pose (clipPose.ts: the mixer skips bones the
  // clip holds still, which let the added head/ear offsets pile up frame after frame)
  const pose0 = clipPose([head, neck, ...ears]);
  const headY = head ? head.getWorldPosition(new Vector3()).y : box.max.y - size.y * 0.3;
  const headH = Math.max(size.y * 0.18, box.max.y - headY);
  const camera = new PerspectiveCamera(28, 1, 0.01, 100);
  const top = box.max.y + size.y * 0.03, bottom = Math.max(box.min.y, headY - headH * 0.42);
  const aim = new Vector3(head ? head.getWorldPosition(new Vector3()).x : center.x, (top + bottom) / 2, center.z);
  const tall = top - bottom, wide = Math.min(size.x, headH * 1.9);
  const fit = () => {
    const half = (camera.fov * Math.PI) / 360;
    const need = Math.max(tall, wide / Math.max(0.3, camera.aspect)) * 1.08;
    const dist = need / 2 / Math.tan(half) + size.z * 0.3;
    camera.position.set(aim.x, aim.y - tall * 0.03, aim.z + dist);
    // near/far around the model (was 0.01..100): depth precision on mobile GPUs for the face's close layers
    camera.near = Math.max(0.01, dist * 0.1); camera.far = dist * 10;
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
  };
  let w = 0, h = 0;
  const resize = () => {
    const nw = Math.max(1, host.clientWidth), nh = Math.max(1, host.clientHeight);
    if (nw === w && nh === h) return;
    w = nw; h = nh;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fit();
    if (!running) draw();
  };
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  ro?.observe(host);

  // --- state ---
  let state: AvatarState = "idle";
  let expression: Expression = expressionFor("idle");
  let look: Look = LOOKS[expression];
  let face = "";
  let current: AnimationAction | null = null;
  let lip: (() => LipFrame) | null = null;
  let lastLip: ReturnType<typeof mouthMix> = mouthMix({ sil: 1 });
  let blinkNow = 0;
  let lastViseme = "";
  const blink = new BlinkClock();
  const pose = { pitch: 0, yaw: 0, roll: 0, ears: 0, open: 0 };
  let t = 0;

  const setFace = (name: string) => {
    if (name === face) return;
    const next = faces.get(name);
    if (!next) return;
    u.tFacePrev.value = mat.map ?? next;
    mat.map = next;
    u.uFaceMix.value = face ? 0 : 1;
    face = name;
  };
  const playLoop = (fam: string, fade = CLIP_FADE_S) => {
    const clips = family(fam);
    if (!clips.length) return;
    const clip = clips[Math.floor(Math.random() * clips.length)];
    const next = mixer.clipAction(clip);
    next.reset(); next.setLoop(LoopRepeat, Infinity); next.timeScale = look.speed * (opts.calm ? 0.8 : 1); next.play();
    if (current && current !== next) current.crossFadeTo(next, fade, false);
    current = next;
  };
  const playOnce = (fam: string) => {
    const clips = family(fam);
    if (!clips.length) return false;
    const next = mixer.clipAction(clips[Math.floor(Math.random() * clips.length)]);
    next.reset(); next.setLoop(LoopOnce, 1); next.clampWhenFinished = true; next.timeScale = 1; next.play();
    if (current && current !== next) current.crossFadeTo(next, CLIP_FADE_S, false);
    current = next;
    return true;
  };
  mixer.addEventListener("finished", (e) => {
    if ((e as unknown as { action: AnimationAction }).action === current) playLoop(loopFor(state, look));
  });
  const apply = (fresh: boolean) => {
    look = LOOKS[expression];
    setFace(look.face);
    if (fresh && look.enter && !opts.calm && playOnce(look.enter)) return;
    const curFam = current?.getClip().name.replace(/_\d+$/, "");
    const fam = loopFor(state, look);
    if (curFam !== fam || !current) playLoop(fam);
    else current.timeScale = look.speed * (opts.calm ? 0.8 : 1);
  };
  apply(false);

  // --- per frame ---
  const draw = () => renderer.render(scene, camera);
  const step = (dt: number) => {
    t += dt;
    pose0.restore();
    mixer.update(dt);
    pose0.save();
    const lf = lip ? lip() : SILENT_FRAME;
    if (lf.viseme !== lastViseme) { lastViseme = lf.viseme; opts.onViseme?.(lf.viseme); }
    const m = mouthMix(lf.weights);
    u.uMouthA.value = m.a; u.uMouthB.value = m.b; u.uMouthMix.value = m.mix; u.uMouthAmt.value = m.amount;
    lastLip = m;
    if (influences.length) morphInfluences(lf.weights, morphDict, influences, opts.calm ? 0.7 : 1);
    if (u.uFaceMix.value < 1) u.uFaceMix.value = Math.min(1, u.uFaceMix.value + dt / 0.25);
    blinkNow = blink.update(t, { listening: state === "listening", open: lf.open });
    u.uEyeAmt.value = blinkNow;
    // head and ears on top of the clip (each frame started from the clip pose: pose0.restore() above)
    pose.open = approach(pose.open, lf.open, dt, 0.08);
    const hm = headMotion(t, state, pose.open, opts.calm);
    // smaller added head pose while a clip raises his hands, so the head never turns into the hand (headScaleFor)
    const k = headScaleFor(current?.getClip().name);
    pose.pitch = approach(pose.pitch, (look.head.pitch + hm.pitch) * k, dt, 0.35);
    pose.yaw = approach(pose.yaw, (look.head.yaw + hm.yaw) * k, dt, 0.45);
    pose.roll = approach(pose.roll, (look.head.roll + hm.roll) * k, dt, 0.45);
    pose.ears = approach(pose.ears, look.ears, dt, 0.3);
    if (head) { head.rotation.x += pose.pitch * 0.65; head.rotation.y += pose.yaw * 0.65; head.rotation.z += pose.roll * 0.65; }
    if (neck) { neck.rotation.x += pose.pitch * 0.35; neck.rotation.y += pose.yaw * 0.35; neck.rotation.z += pose.roll * 0.35; }
    const twitch = Math.max(0, Math.sin(t * 1.7 + 2)) ** 30 * 0.12;   // now and then an ear flicks
    ears.forEach((ear, i) => { if (ear) { ear.rotation.x += -pose.ears * 0.22; ear.rotation.z += (i ? 1 : -1) * (pose.ears * 0.1 + (i ? twitch : 0)); } });
  };

  let raf = 0, running = false, last = 0, disposed = false;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    step(dt);
    draw();
  };
  resize();
  step(0);
  draw();

  return {
    setState(s, asked) {
      const ex = expressionFor(s, asked);
      const fresh = ex !== expression, moved = s !== state;
      state = s; expression = ex;
      if (fresh) apply(true);
      else if (moved) apply(false); // same face, new body loop (talk / listen / think)
      if (!running && !disposed) { step(0); draw(); }
    },
    setLip(source) { lip = source; },
    setRunning(on) {
      if (on === running || disposed) return;
      running = on;
      if (on) { last = 0; raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf);
    },
    renderOnce() { if (!disposed) { step(1 / 60); draw(); } },
    debug: () => ({ state, expression, face, mouth: lastLip, blink: blinkNow, morphs: influences.reduce((a, b) => a + b, 0) }),
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf); running = false;
      ro?.disconnect();
      mixer.stopAllAction(); mixer.uncacheRoot(model);
      for (const tex of faces.values()) tex.dispose();
      mouthTex.dispose(); eyeTex.dispose(); mat.dispose();
      renderer.dispose(); renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

/** Tests: names of the clip families the tutor uses (they must exist in barfi.glb). */
export const TUTOR_CLIP_FAMILIES = [...new Set(["encourage", "idle", "think", ...Object.values(LOOKS).flatMap((l) => [l.loop, ...(l.enter ? [l.enter] : [])])])];
