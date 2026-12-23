// The launch splash (web and the Android app): plays EVERY time the app opens (each page load and reload, deep links,
// an installed PWA launch, an Android cold start) for at least SPLASH_MIN_MS, and stays up while the app is still
// loading. Nothing remembers that it was seen: no storage, cookie or session flag is read or written here, so it never
// skips. The Android app also plays it again when it comes back after more than RESUME_REPLAY_MS in the background
// (lib/native.ts -> replaySplash), as an overlay over the app, so the learner stays exactly where they were. Its first frame is plain HTML/CSS in index.html (#splash: snowy sky, the name,
// the Laal Community footer), so it shows before any script. This module (in the main bundle; no three.js) adds the
// live 3D Barfi from a lazily loaded chunk (splashScene.ts), or the still render of the same 3D model where WebGL
// can't run, motion is reduced, or the model is slow to arrive. Never a flat picture moved with CSS.

/** Barfi (the live 3D, or the still render when the 3D can't come) stays on screen at least this long (ms). The clock
 *  starts when he appears, never at navigation start: on a slow phone network the page itself can take seconds to
 *  paint, and a clock started at navigation start had used up most of the minimum before anyone saw the splash. */
export const SPLASH_MIN_MS = 3200;
/** Wait this long (from when the splash was first painted) for the 3D model to be ready before showing the still
 *  render of it instead (ms). Before then the stage keeps its soft glow, never a picture that the 3D then replaces. */
export const BARFI_WAIT_MS = 6000;
/** The splash's own fade-out (ms; matches #splash.sp-hide in index.html). */
export const SPLASH_FADE_MS = 420;
/** The 3D splash model and its face textures (public/3d/splash/, runtime-cached by the service worker). */
export const SPLASH_GLB = "3d/splash/barfi-splash.glb";
/** The faces the splash clips use (faceSets/barfi-splash.json), so a first visit downloads only these. */
export const SPLASH_FACES = ["neutral", "blink", "surprised", "smile", "smile_blink", "grin", "grin_blink"] as const;
/** Back in the foreground (Android) after more than this in the background: the splash plays again (ms). */
export const RESUME_REPLAY_MS = 60_000;
/** Should the splash play again after `awayMs` in the background? */
export const shouldReplay = (awayMs: number) => Number.isFinite(awayMs) && awayMs > RESUME_REPLAY_MS;

/** How long to keep the splash up from `now`: until Barfi has been on screen SPLASH_MIN_MS. `barfiAt` is when he
 *  appeared (ms, same clock as `now`). Never less than 0. */
export function exitDelay(now: number, barfiAt: number, min = SPLASH_MIN_MS): number {
  return Math.max(0, barfiAt + min - now);
}

/** How long, from `now`, to keep waiting for the 3D before the still render (`shownAt`: when the splash was painted). */
export function stillDelay(now: number, shownAt: number, wait = BARFI_WAIT_MS): number {
  return Math.max(0, shownAt + wait - now);
}

/** May a 3D model that became ready replace what is on screen? Only while the still is not up yet: once it is, it
 *  stays (no pop from a picture to the 3D). */
export const canSwapIn = (stillShown: boolean) => !stillShown;

export interface SplashEnv { webgl: boolean; reducedMotion: boolean; saveData: boolean }
/** The live 3D splash runs only with WebGL, normal motion, and no data saver; otherwise the still render. */
export const wants3D = (e: SplashEnv) => e.webgl && !e.reducedMotion && !e.saveData;

import { hasWebGL, isGlb, isLowEnd } from "../three/support";
import { weakNet } from "../lib/weaknet";

interface SceneHandle { start(offset: number): void; setRunning(on: boolean): void; dispose(): void }

/** One showing of the splash: the page load's, or a replay after the app comes back from the background. */
interface Run {
  el: HTMLElement; shownAt: number; gone: boolean; finishing: boolean; scene: SceneHandle | null;
  /** When Barfi appeared (3D or still), or null while he is still on his way. */
  barfiAt: number | null;
  /** The app asked the splash to leave (it has drawn its first screen) and is waiting for Barfi's time. */
  wantLeave: boolean; onHidden?: () => void;
  /** Resolves when Barfi has appeared (or the splash is gone): see afterSplashBarfi. */
  settled: Promise<void>; settle: () => void;
}

let started = false;
let run: Run | null = null;
/** The splash exactly as index.html wrote it (before any script touched it), to play it again on a resume. */
let markup: string | null = null;
const now = () => (typeof performance !== "undefined" ? performance.now() : 0);
/** When the page's splash was first painted: index.html records it in the first animation frame after #splash
 *  (window.__barfiSplashShown), so the clock starts when it is really on screen. */
const pageShownAt = () => {
  const t = (globalThis as { __barfiSplashShown?: number }).__barfiSplashShown;
  return typeof t === "number" && Number.isFinite(t) ? t : now();
};

function env(): SplashEnv {
  const mm = (q: string) => typeof matchMedia === "function" && matchMedia(q).matches;
  // a weak network (data saver, 2G/3G, slow link) counts as data saver: the still splash, no 3D download to wait for
  return { webgl: true, reducedMotion: mm("(prefers-reduced-motion: reduce)"), saveData: weakNet() };
}

/** Starts the splash's live part. Called once, as early as main.tsx runs. */
export function startSplash(): void {
  if (started || typeof document === "undefined") return;
  started = true;
  const el = document.getElementById("splash");
  if (!el) { markGone(); return; }
  markup = el.outerHTML;
  play(el, pageShownAt());
}

function play(el: HTMLElement, shownAt: number): void {
  const stage = el.querySelector<HTMLElement>(".sp-stage");
  let settle = () => {};
  const settled = new Promise<void>((ok) => { settle = ok; });
  const r: Run = { el, shownAt, gone: false, finishing: false, scene: null, barfiAt: null, wantLeave: false, settled, settle };
  run = r;
  const appeared = () => { if (r.barfiAt === null) { r.barfiAt = now(); r.settle(); tryLeave(r); } };
  let stillShown = false;
  const showStill = () => {
    if (stillShown || el.classList.contains("sp-live")) return;
    stillShown = true; el.classList.add("sp-still"); appeared();
  };
  // the page's own CSS already faded the still in (a very slow script): keep it on screen as this takes over
  if (stillDelay(now(), shownAt) === 0) showStill();
  el.classList.add("sp-js");
  if (!stage || !wants3D(env())) { showStill(); return; }
  const stillTimer = setTimeout(showStill, stillDelay(now(), shownAt));
  const fallBack = () => { clearTimeout(stillTimer); showStill(); };
  void (async () => {
    if (!hasWebGL()) { fallBack(); return; }
    const glb = await fetchGlb();
    if (r.gone) return;
    if (!glb) { fallBack(); return; }
    const { createSplashScene } = await import("./splashScene");
    if (r.gone) return;
    const lowEnd = isLowEnd();
    const handle = await createSplashScene(stage, glb, { lowEnd, dpr: Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 1.75), onLost: () => { el.classList.remove("sp-live"); stillShown = false; showStill(); } });
    if (r.gone || !canSwapIn(stillShown)) { handle.dispose(); return; }
    clearTimeout(stillTimer);
    r.scene = handle;
    handle.start(0);              // he is ready before anyone could miss him: the notice clip plays from the top
    el.classList.remove("sp-still");
    el.classList.add("sp-live");
    // his time on screen counts from the first frame that shows him (the frame after this one has been painted)
    requestAnimationFrame(() => requestAnimationFrame(appeared));
    setTimeout(appeared, 1500);    // no frames (a hidden tab): never wait on them
  })().catch(fallBack);
}

// a hidden tab (or the app sent to the background) stops drawing
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => run?.scene?.setRunning(document.visibilityState !== "hidden"));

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

/** `html.sp-gone` from the moment the first splash starts to fade (or at once when there is none): screens behind
 *  it, such as the sign-in welcome, hold their entrance until then so it plays where the learner can see it. */
function markGone(): void {
  if (typeof document !== "undefined") document.documentElement.classList.add("sp-gone");
}

/** The app wants the splash gone: leave once Barfi has had his SPLASH_MIN_MS on screen (never sooner), then clean up. */
function leave(r: Run, onHidden?: () => void): void {
  if (r.wantLeave) return;
  r.wantLeave = true; r.onHidden = onHidden;
  tryLeave(r);
}

function tryLeave(r: Run): void {
  if (!r.wantLeave || r.finishing || r.barfiAt === null) return;
  r.finishing = true;
  setTimeout(() => {
    r.gone = true;
    markGone();
    r.settle();
    r.onHidden?.();
    r.el.classList.add("sp-hide");
    setTimeout(() => { r.scene?.dispose(); r.scene = null; r.el.remove(); if (run === r) run = null; }, SPLASH_FADE_MS + 40);
  }, exitDelay(now(), r.barfiAt));
}

/** Resolves once the splash's Barfi is on screen (or there is no splash): the app's other 3D characters wait for it
 *  before downloading, so on a weak network the splash model gets the bandwidth first. */
export function afterSplashBarfi(): Promise<void> {
  return run && run.barfiAt === null && !run.gone ? run.settled : Promise.resolve();
}

/** The app has drawn its first screen: leave once the minimum time is up (never sooner), then clean up. */
export function finishSplash(onHidden?: () => void): void {
  if (typeof document === "undefined" || !run) return;
  leave(run, onHidden);
}

/** Play the splash again over the app as it is (the Android app back from the background: see shouldReplay). The
 *  app underneath is not touched, so the learner is exactly where they left off when it fades. Returns false when
 *  there is nothing to replay (no splash in the page) or one is already on screen. */
export function replaySplash(): boolean {
  if (typeof document === "undefined" || !markup || document.getElementById("splash")) return false;
  const tpl = document.createElement("template");
  tpl.innerHTML = markup;
  const el = tpl.content.firstElementChild as HTMLElement | null;
  if (!el) return false;
  document.body.prepend(el);
  play(el, now());
  leave(run!);
  return true;
}
