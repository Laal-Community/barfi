// The launch splash (web and the Android app): plays every time the app opens, for at least SPLASH_MIN_MS, and stays
// up while the app is still loading. Its first frame is plain HTML/CSS in index.html (#splash: snowy sky, the name,
// the Laal Community footer), so it shows before any script. This module (in the main bundle; no three.js) adds the
// live 3D Barfi from a lazily loaded chunk (splashScene.ts), or the still render of the same 3D model where WebGL
// can't run, motion is reduced, or the model is slow to arrive. Never a flat picture moved with CSS.

/** The splash shows at least this long from the moment the page started (ms). */
export const SPLASH_MIN_MS = 3200;
/** The 3D isn't drawing yet by now (slow network or phone): the still render of the model fades in instead (ms). */
export const POSTER_AFTER_MS = 1200;
/** After this, a late 3D model is not swapped in any more: the still stays until the splash leaves (ms). */
export const LATE_SWAP_MS = 2000;
/** The splash's own fade-out (ms; matches #splash.sp-hide in index.html). */
export const SPLASH_FADE_MS = 420;
/** The 3D splash model and its face textures (public/3d/splash/, runtime-cached by the service worker). */
export const SPLASH_GLB = "3d/splash/barfi-splash.glb";
/** The faces the splash clips use (faceSets/barfi-splash.json), so a first visit downloads only these. */
export const SPLASH_FACES = ["neutral", "blink", "surprised", "smile", "smile_blink", "grin", "grin_blink"] as const;
/** When Barfi lifts his head in splash_notice_1 (s): a late start skips into the clip so the look-up is still seen. */
export const NOTICE_LOOK_UP_S = 0.85;

/** How long to keep the splash up from `now` (ms since page start): the rest of the minimum, never less than 0. */
export function exitDelay(now: number, min = SPLASH_MIN_MS): number {
  return Math.max(0, min - now);
}

/** Where to start splash_notice_1 when the 3D is ready at `readyAt` ms: from the top when early, else part-way in so
 *  Barfi still looks up at you (about 1 s before the splash can leave). Seconds into the clip. */
export function noticeOffset(readyAt: number, min = SPLASH_MIN_MS): number {
  const left = (min - readyAt) / 1000;          // seconds until the splash may leave
  const want = NOTICE_LOOK_UP_S + 1.1;          // look down a moment, look up, and smile for a second
  return Math.max(0, Math.min(NOTICE_LOOK_UP_S - 0.25, want - left));
}

/** May a 3D model that became ready at `readyAt` still replace the still picture? */
export const canSwapIn = (readyAt: number, posterShown: boolean) => !posterShown || readyAt < LATE_SWAP_MS;

export interface SplashEnv { webgl: boolean; reducedMotion: boolean; saveData: boolean }
/** The live 3D splash runs only with WebGL, normal motion, and no data saver; otherwise the still render. */
export const wants3D = (e: SplashEnv) => e.webgl && !e.reducedMotion && !e.saveData;

import { hasWebGL, isGlb, isLowEnd } from "../three/support";

interface SceneHandle { start(offset: number): void; setRunning(on: boolean): void; dispose(): void }

let started = false;
let finishing = false;
/** The splash has left the screen (its fade-out began): nothing more is added to it. */
let gone = false;
let scene: SceneHandle | null = null;
const now = () => (typeof performance !== "undefined" ? performance.now() : 0);

function env(): SplashEnv {
  const mm = (q: string) => typeof matchMedia === "function" && matchMedia(q).matches;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return { webgl: true, reducedMotion: mm("(prefers-reduced-motion: reduce)"), saveData: !!conn?.saveData };
}

/** Starts the splash's live part. Called once, as early as main.tsx runs. */
export function startSplash(): void {
  if (started || typeof document === "undefined") return;
  started = true;
  const el = document.getElementById("splash");
  const stage = el?.querySelector<HTMLElement>(".sp-stage");
  if (!el || !stage) return;
  const e = env();
  let posterShown = false;
  const showPoster = () => { if (!posterShown && !el.classList.contains("sp-live")) { posterShown = true; el.classList.add("sp-still"); } };
  // the page's own CSS already faded the still in (a slow script): keep it on screen as this takes over
  if (now() >= POSTER_AFTER_MS) showPoster();
  el.classList.add("sp-js");
  if (!wants3D(e)) { showPoster(); return; }
  const posterTimer = setTimeout(showPoster, Math.max(0, POSTER_AFTER_MS - now()));
  void (async () => {
    if (!hasWebGL()) { clearTimeout(posterTimer); showPoster(); return; }
    const glb = await fetchGlb();
    if (gone) return;
    if (!glb) { clearTimeout(posterTimer); showPoster(); return; }
    const { createSplashScene } = await import("./splashScene");
    if (gone) return;
    const lowEnd = isLowEnd();
    const handle = await createSplashScene(stage, glb, { lowEnd, dpr: Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 1.75), onLost: () => { el.classList.remove("sp-live"); showPoster(); } });
    const at = now();
    if (gone || !canSwapIn(at, posterShown)) { handle.dispose(); return; }
    clearTimeout(posterTimer);
    scene = handle;
    handle.start(noticeOffset(at));
    // a hidden tab (or the app sent to the background) stops drawing
    document.addEventListener("visibilitychange", () => scene?.setRunning(document.visibilityState !== "hidden"));
    el.classList.remove("sp-still");
    el.classList.add("sp-live");
  })().catch(() => { clearTimeout(posterTimer); showPoster(); });
}

async function fetchGlb(): Promise<ArrayBuffer | null> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL ?? "/"}${SPLASH_GLB}`);
    if (!r.ok) return null;
    const buf = await r.arrayBuffer();
    return isGlb(buf) ? buf : null;
  } catch {
    return null;
  }
}

/** The app has drawn its first screen: leave once the minimum time is up (never sooner), then clean up. */
export function finishSplash(onHidden?: () => void): void {
  if (finishing || typeof document === "undefined") return;
  finishing = true;
  const el = document.getElementById("splash");
  setTimeout(() => {
    gone = true;
    onHidden?.();
    if (!el) return;
    el.classList.add("sp-hide");
    setTimeout(() => { scene?.dispose(); scene = null; el.remove(); }, SPLASH_FADE_MS + 40);
  }, exitDelay(now()));
}
