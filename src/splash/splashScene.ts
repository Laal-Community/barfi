// The splash's live 3D (lazy chunk with three.js): Barfi holding his phone, logo to you, plays splash_notice_1 (looks
// at the phone, lifts his head, notices you: surprised -> blink -> grin, ear twitch, a little wave) and then loops
// splash_idle_1. Around him: drifting snow (one Points draw, in front of and behind him), a soft glow behind him and
// a few sparkles on the look-up beat. Cheap on a low-end phone: capped pixel ratio, no antialias there, fewer flakes,
// one shared face texture, small canvas textures, no post-processing.
// Model: art3d/splash/build_splash.py (Blender) -> public/3d/splash/barfi-splash.glb (meshopt).
import {
  AdditiveBlending, AnimationMixer, CanvasTexture, DirectionalLight, BufferAttribute, BufferGeometry, HemisphereLight,
  LoopOnce, LoopRepeat, PerspectiveCamera, Points, PointsMaterial, Scene, SRGBColorSpace, Sprite, SpriteMaterial,
  WebGLRenderer, type AnimationAction, type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { FaceController } from "../three/faceController";
import { SPLASH_FACES } from "./splash";

/** The most to wait for the face textures once the model is parsed (ms). */
const FACES_WAIT_MS = 2500;

/** Camera (three.js, Y up): keep in sync with art3d/splash/render_poster.py so the still and the 3D line up. */
export const CAM = { y: 0.53, d: 2.35, fov: 30 } as const;

export interface SplashSceneOptions {
  lowEnd: boolean; dpr: number; onLost?: () => void;
  /** Peak opacity of the soft glow behind him (default: by colour scheme). The sign-in gate keeps it faint on the mountains. */
  glow?: number;
}
export interface SplashScene { start(offset: number): void; setRunning(on: boolean): void; dispose(): void }

function softDot(size = 32): CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.45, "rgba(255,255,255,.85)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, size, size);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

function star(size = 64): CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d")!; const m = size / 2;
  const glow = g.createRadialGradient(m, m, 0, m, m, m);
  glow.addColorStop(0, "rgba(255,255,255,.9)"); glow.addColorStop(0.25, "rgba(200,225,255,.35)"); glow.addColorStop(1, "rgba(200,225,255,0)");
  g.fillStyle = glow; g.fillRect(0, 0, size, size);
  g.fillStyle = "#fff"; g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, r = i % 2 ? size * 0.07 : size * 0.48;
    g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
  }
  g.closePath(); g.fill();
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

export async function createSplashScene(host: HTMLElement, glb: ArrayBuffer, opts: SplashSceneOptions): Promise<SplashScene> {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, "");
  const renderer = new WebGLRenderer({ alpha: true, antialias: !opts.lowEnd, powerPreference: "low-power" });
  renderer.setPixelRatio(opts.dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = "sp-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); opts.onLost?.(); });

  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0xc4d2e8, 2.9));
  const sun = new DirectionalLight(0xffffff, 2.4); sun.position.set(-1.2, 2.6, 3.4); scene.add(sun);
  const rim = new DirectionalLight(0xcfe2ff, 1.2); rim.position.set(2.2, 1.6, -2.4); scene.add(rim);

  const model: Object3D = gltf.scene;
  scene.add(model);
  const camera = new PerspectiveCamera(CAM.fov, 1, 0.05, 50);

  // soft glow behind him (a cheap stand-in for bloom)
  const dot = softDot(64);
  // (kept inside the canvas's view, so it never shows a hard edge; fainter on the dark theme)
  const dark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  const glowMax = opts.glow ?? (dark ? 0.3 : 0.75);
  const glow = new Sprite(new SpriteMaterial({ map: dot, color: 0xdcebff, transparent: true, opacity: glowMax, depthWrite: false }));
  glow.position.set(0, 0.6, -0.5); glow.scale.set(1.05, 1.05, 1); glow.renderOrder = -1;
  scene.add(glow);

  // snow: flakes in a box around him, some in front (bigger, softer), drifting down with a sway
  const N = opts.lowEnd ? 70 : 150;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  const W = 1.5, H = 1.5, D0 = -1.4, D1 = 1.1;
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * W * 2; pos[i * 3 + 1] = Math.random() * H * 1.2 - 0.1; pos[i * 3 + 2] = D0 + Math.random() * (D1 - D0);
    seed[i] = Math.random() * 10;
  }
  const snowGeo = new BufferGeometry(); snowGeo.setAttribute("position", new BufferAttribute(pos, 3));
  const flake = softDot(32);
  const snowMat = new PointsMaterial({ map: flake, size: 0.035, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false, color: 0xffffff });
  const snow = new Points(snowGeo, snowMat); snow.frustumCulled = false;
  scene.add(snow);

  // sparkles: twinkle around the phone and his head when he looks up, then now and then
  const starTex = star(64);
  const sparkles = [
    { at: 0.95, x: 0.19, y: 0.5, z: 0.4, s: 0.11 }, { at: 1.1, x: -0.2, y: 0.82, z: 0.25, s: 0.09 },
    { at: 1.25, x: 0.24, y: 0.98, z: 0.2, s: 0.08 }, { at: 1.45, x: -0.14, y: 0.36, z: 0.45, s: 0.07 },
  ].map((p) => {
    const sp = new Sprite(new SpriteMaterial({ map: starTex, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending }));
    sp.position.set(p.x, p.y, p.z); sp.scale.set(0.001, 0.001, 1); scene.add(sp);
    return { sp, ...p };
  });

  const faces = new FaceController(model, renderer, "barfi-splash", { lowMemory: opts.lowEnd, only: SPLASH_FACES });
  const mixer = new AnimationMixer(model);
  const clip = (n: string) => gltf.animations.find((a) => a.name === n);
  const noticeClip = clip("splash_notice_1"), idleClip = clip("splash_idle_1");
  let current: AnimationAction | null = null;
  if (idleClip) { current = mixer.clipAction(idleClip); current.play(); mixer.update(0); }

  let w = 0, h = 0;
  const resize = () => {
    const nw = Math.max(1, host.clientWidth), nh = Math.max(1, host.clientHeight);
    if (nw === w && nh === h) return;
    w = nw; h = nh; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  const place = (k: number) => {
    // a slow cinematic push-in over the first 1.4 s, then a faint drift
    camera.position.set(0.04 * Math.sin(k * 0.6), CAM.y + 0.03 * (1 - Math.min(1, k / 1.4)), CAM.d * (1 + 0.07 * Math.pow(1 - Math.min(1, k / 1.4), 3)));
    camera.lookAt(0, CAM.y, 0);
  };
  resize(); place(0);
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  ro?.observe(host);

  mixer.addEventListener("finished", () => {
    if (!idleClip || !current) return;
    const idle = mixer.clipAction(idleClip);
    idle.reset(); idle.setLoop(LoopRepeat, Infinity); idle.play();
    current.crossFadeTo(idle, 0.35, false); current = idle; faces.follow(idle);
  });

  let raf = 0, running = false, last = 0, t0 = 0, disposed = false;
  const frame = (nowMs: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (nowMs - last) / 1000) : 0; last = nowMs;
    if (!t0) t0 = nowMs;
    const k = (nowMs - t0) / 1000;
    mixer.update(dt); faces.update();
    const p = snowGeo.attributes.position as BufferAttribute; const a = p.array as Float32Array;
    for (let i = 0; i < N; i++) {
      const z = a[i * 3 + 2], near = (z - D0) / (D1 - D0);
      a[i * 3 + 1] -= dt * (0.08 + 0.1 * near);
      a[i * 3] += dt * 0.05 * Math.sin(k * 0.9 + seed[i]);
      if (a[i * 3 + 1] < -0.15) { a[i * 3 + 1] = H * 1.1; a[i * 3] = (Math.random() - 0.5) * W * 2; }
    }
    p.needsUpdate = true;
    const ct = current?.getClip().name === "splash_notice_1" ? current.time : 99;
    for (const s of sparkles) {
      const u = (ct - s.at) / 0.7;
      const v = u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
      (s.sp.material as SpriteMaterial).opacity = v;
      s.sp.material.rotation = u * 1.2;
      const sc = 0.001 + s.s * v; s.sp.scale.set(sc, sc, 1);
    }
    glow.material.opacity = glowMax * (0.85 + 0.15 * Math.sin(k * 1.7));
    place(k);
    renderer.render(scene, camera);
  };

  const setRunning = (on: boolean) => {
    if (on === running || disposed) return;
    running = on;
    if (on) { last = 0; raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf);
  };
  // his face textures arrive with him (preloaded by index.html, so this is usually instant): never show the model
  // with a stand-in face that then changes. A face that is very late is not waited for forever.
  await Promise.race([faces.ready.catch(() => undefined), new Promise((ok) => setTimeout(ok, FACES_WAIT_MS))]);
  // compile the shaders and upload the textures now, while the stage still shows its glow: the first frame drawn
  // after start() would otherwise freeze the page for up to a second on a phone, eating into his time on screen
  try { mixer.update(0); faces.update(); resize(); place(0); renderer.compile(scene, camera); renderer.render(scene, camera); } catch { /* drawn on the first frame instead */ }

  return {
    start(offset) {
      host.appendChild(canvas);
      if (noticeClip) {
        const a = mixer.clipAction(noticeClip);
        a.reset(); a.setLoop(LoopOnce, 1); a.clampWhenFinished = true; a.play(); a.time = offset;
        if (current && current !== a) current.stop();
        current = a; faces.follow(a);
      }
      mixer.update(0); faces.update();
      setRunning(true);
    },
    setRunning,
    dispose() {
      disposed = true; cancelAnimationFrame(raf); running = false;
      ro?.disconnect(); faces.dispose(); mixer.stopAllAction();
      snowGeo.dispose(); snowMat.dispose(); flake.dispose(); dot.dispose(); starTex.dispose(); glow.material.dispose();
      for (const s of sparkles) s.sp.material.dispose();
      model.traverse((o) => {
        const m = o as Object3D & { geometry?: { dispose(): void }; material?: { dispose(): void; map?: { dispose(): void } | null } };
        m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose();
      });
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}
