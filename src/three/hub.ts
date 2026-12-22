// One shared WebGL renderer for the scenery scenes (Home diorama, Barfi on the trail, streak lantern, profile shelf).
// Each scene keeps a plain 2D canvas in the page; the shared renderer draws a scene off screen and copies the frame
// into that canvas. So the app holds ONE extra WebGL context however many scenes are mounted, and the budget
// (budget.ts) lets only the scene most on screen animate; the others keep their last frame, standing still, and draw
// again only when something changes. Everything is disposed when a scene unmounts, and the renderer itself a few
// seconds after the last scene has gone. Loaded lazily with three.js (its own chunk).
import { SRGBColorSpace, WebGLRenderer, type PerspectiveCamera, type Scene } from "three";
import { pickActive } from "./budget";

export interface ViewSpec {
  scene: Scene;
  camera: PerspectiveCamera;
  /** Moves at all (false: one still frame, e.g. reduced motion). */
  animated: boolean;
  /** Budget weight (budget.ts). */
  priority?: number;
  /** Advance the scene by dt seconds (t: seconds since the view started). */
  tick?(dt: number, t: number): void;
  /** The view's box changed size (the camera's aspect is already set). */
  resize?(w: number, h: number): void;
  /** Free the scene's geometries, materials and textures. */
  dispose(): void;
}

export interface HubView {
  /** Draw a fresh frame (a still scene whose look changed). */
  invalidate(): void;
  dispose(): void;
}

export interface ViewOptions {
  dpr: number;
  /** Cheap phone: the moving scene draws at most 30 frames a second. */
  lowEnd: boolean;
  /** The browser took WebGL away (memory pressure): the owner shows its fallback. */
  onLost?(): void;
}

interface Entry {
  id: number; host: HTMLElement; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D;
  spec: ViewSpec; opts: ViewOptions; w: number; h: number; area: number; dirty: boolean; started: number; last: number;
  io: IntersectionObserver | null; ro: ResizeObserver | null;
}

let renderer: WebGLRenderer | null = null;
let lostOnce = false;
let nextId = 1;
const entries = new Map<number, Entry>();
let raf = 0, lastFrame = 0, idleTimer = 0;

/** The shared renderer, made on first use. Null when WebGL can't be had. */
export function sharedRenderer(): WebGLRenderer | null {
  if (renderer) return renderer;
  if (lostOnce) return null;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power", preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lostOnce = true;
    const gone = [...entries.values()];
    renderer = null;
    for (const en of gone) en.opts.onLost?.();
  });
  return renderer;
}

/** Tests and diagnostics: how many scenes are mounted, and which one animates now. */
export const hubState = () => ({ views: entries.size, active: activeId(), hasRenderer: !!renderer });

const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

function activeId(): number | null {
  if (hidden()) return null;
  return pickActive([...entries.values()].map((e) => ({ id: e.id, visibleArea: e.area, priority: e.spec.priority ?? 1, animated: e.spec.animated })));
}

function draw(e: Entry) {
  const r = renderer;
  if (!r || !e.w || !e.h) return;
  const pw = Math.max(1, Math.round(e.w * e.opts.dpr)), ph = Math.max(1, Math.round(e.h * e.opts.dpr));
  const size = r.domElement;
  if (size.width !== pw || size.height !== ph) r.setSize(pw, ph, false);
  if (e.canvas.width !== pw || e.canvas.height !== ph) { e.canvas.width = pw; e.canvas.height = ph; }
  r.render(e.spec.scene, e.spec.camera);
  e.ctx.clearRect(0, 0, pw, ph);
  e.ctx.drawImage(r.domElement, 0, 0);
  e.dirty = false;
}

function frame(now: number) {
  raf = 0;
  const act = activeId();
  for (const e of entries.values()) {
    if (e.id === act) {
      // cheap phones: at most 30 frames a second for the one moving scene
      if (e.opts.lowEnd && now - lastFrame < 31) continue;
      const dt = e.last ? Math.min(0.05, (now - e.last) / 1000) : 0;
      e.last = now;
      e.spec.tick?.(dt, (now - e.started) / 1000);
      draw(e);
      lastFrame = now;
    } else {
      e.last = 0;
      if (e.dirty && e.area > 0) { e.spec.tick?.(0, (now - e.started) / 1000); draw(e); }
    }
  }
  if (act !== null || [...entries.values()].some((e) => e.dirty && e.area > 0)) schedule();
}

function schedule() {
  if (!raf && typeof requestAnimationFrame === "function") raf = requestAnimationFrame(frame);
}

if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (!hidden()) { for (const e of entries.values()) e.dirty = true; schedule(); } });

/**
 * Mounts a scene in `host` (a 2D canvas is added to it). `build` gets the shared renderer (to prepare textures) and
 * returns the scene. Resolves to null when WebGL can't run here.
 */
export async function createView(host: HTMLElement, build: (r: WebGLRenderer) => ViewSpec | Promise<ViewSpec>, opts: ViewOptions): Promise<HubView | null> {
  const r = sharedRenderer();
  if (!r) return null;
  window.clearTimeout(idleTimer);
  const spec = await build(r);
  const canvas = document.createElement("canvas");
  canvas.className = "hub-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  if (!ctx) { spec.dispose(); return null; }
  host.appendChild(canvas);
  const e: Entry = { id: nextId++, host, canvas, ctx, spec, opts, w: 0, h: 0, area: 0, dirty: true, started: performance.now(), last: 0, io: null, ro: null };
  const resize = () => {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    if (w === e.w && h === e.h) return;
    e.w = w; e.h = h;
    spec.camera.aspect = w / h;
    spec.camera.updateProjectionMatrix();
    spec.resize?.(w, h);
    e.dirty = true;
    schedule();
  };
  resize();
  if (typeof ResizeObserver === "function") { e.ro = new ResizeObserver(resize); e.ro.observe(host); }
  if (typeof IntersectionObserver === "function") {
    e.io = new IntersectionObserver((es) => {
      const x = es[es.length - 1];
      e.area = x.isIntersecting ? x.intersectionRect.width * x.intersectionRect.height : 0;
      schedule();
    }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] });
    e.io.observe(host);
  } else e.area = e.w * e.h;
  entries.set(e.id, e);
  schedule();
  return {
    invalidate() { e.dirty = true; schedule(); },
    dispose() {
      if (!entries.delete(e.id)) return;
      e.io?.disconnect(); e.ro?.disconnect();
      spec.dispose();
      canvas.remove();
      // let the GPU go once no scene has needed it for a while
      if (!entries.size) {
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(() => { if (!entries.size && renderer) { renderer.dispose(); renderer.forceContextLoss(); renderer = null; } }, 4000);
      }
    },
  };
}
