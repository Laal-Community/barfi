// The live 3D Barfi on the sign-in gate (components/Account.tsx WelcomeGate). The same model, face textures and scene
// as the launch splash (public/3d/splash/barfi-splash.glb, bundled in the APK, already in the HTTP cache on the web),
// so it costs no download and no APK weight. He plays the splash's notice clip (looks up, notices you, grins, a little
// wave) and then idles with blinks. Started only after the splash has gone, so two WebGL scenes never run at once.
import { SPLASH_GLB, afterSplashBarfi, wants3D } from "./splash";
import type { SplashScene } from "./splashScene";
import { hasWebGL, isGlb, isLowEnd } from "../three/support";

/** Resolves once html.sp-gone is set (the splash started to fade) and its fade has finished. */
function splashGone(): Promise<void> {
  const root = document.documentElement;
  const settle = () => new Promise<void>((ok) => setTimeout(ok, 480)); // SPLASH_FADE_MS + its clean-up
  if (root.classList.contains("sp-gone")) return document.getElementById("splash") ? settle() : Promise.resolve();
  return new Promise((ok) => {
    const mo = new MutationObserver(() => { if (root.classList.contains("sp-gone")) { mo.disconnect(); void settle().then(ok); } });
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
  });
}

/** Mounts the 3D Barfi into `host` and starts him. Resolves null when the 3D can't or shouldn't run (no WebGL, reduced
 *  motion, data saver, a failed load), in which case the caller keeps the still portrait. */
export async function mountGateBarfi(host: HTMLElement, isCancelled: () => boolean, onLost: () => void): Promise<SplashScene | null> {
  const mm = (q: string) => typeof matchMedia === "function" && matchMedia(q).matches;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (!wants3D({ webgl: true, reducedMotion: mm("(prefers-reduced-motion: reduce)"), saveData: !!conn?.saveData }) || !hasWebGL()) return null;
  await afterSplashBarfi();
  await splashGone();
  if (isCancelled()) return null;
  try {
    const r = await fetch(`${import.meta.env.BASE_URL ?? "/"}${SPLASH_GLB}`);
    if (!r.ok) return null;
    const glb = await r.arrayBuffer();
    if (!isGlb(glb) || isCancelled()) return null;
    const { createSplashScene } = await import("./splashScene");
    if (isCancelled()) return null;
    const lowEnd = isLowEnd();
    const scene = await createSplashScene(host, glb, { lowEnd, dpr: Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 1.75), glow: 0.22, onLost });
    if (isCancelled()) { scene.dispose(); return null; }
    scene.start(0);
    return scene;
  } catch {
    return null;
  }
}
