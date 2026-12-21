// @vitest-environment jsdom
// The splash plays on EVERY open: nothing remembers that it was seen, so a second, third... load shows it again, even
// with storage full of the app's own data. And the Android app plays it again after more than a minute away.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "..", "..");
const HTML = readFileSync(join(ROOT, "index.html"), "utf8");
const SPLASH = HTML.slice(HTML.indexOf('<div id="splash"'), HTML.indexOf("<!-- Shown until the app starts"));

/** A fresh page load: the page's markup, then a fresh copy of the splash module (as a reload gets). */
async function load() {
  // a new page: its clock (performance.now) starts again from 0
  vi.useRealTimers(); vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
  document.body.innerHTML = `${SPLASH}<div id="app"></div>`;
  vi.resetModules();
  // reduced motion: the still render, so no WebGL or network is needed in the test
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
  return import("./splash");
}

describe("splash on repeat loads", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("shows on every load and reload, however much the app has stored", async () => {
    for (let i = 0; i < 4; i++) {
      // what a returning learner's browser holds: progress, settings, a session (the splash must ignore all of it)
      localStorage.setItem(`barfi-progress-${i}`, "{}"); sessionStorage.setItem("barfi-session", String(i));
      document.cookie = `seen=${i}`;
      const s = await load();
      s.startSplash();
      const el = document.getElementById("splash");
      expect(el, `load ${i + 1}`).not.toBeNull();
      expect(el!.classList.contains("sp-hide"), `load ${i + 1}`).toBe(false);
      expect(el!.classList.contains("sp-js")).toBe(true);
      s.finishSplash();
      vi.advanceTimersByTime(s.SPLASH_MIN_MS - 100);
      expect(document.getElementById("splash")?.classList.contains("sp-hide"), "stays the minimum time").toBe(false);
      vi.advanceTimersByTime(100 + s.SPLASH_FADE_MS + 100);
      expect(document.getElementById("splash"), "gone after it played").toBeNull();
    }
  });

  it("counts the minimum from when the splash was painted and Barfi appeared, not from navigation start", async () => {
    const s = await load();
    // a slow phone network: 2.7 s pass before the page paints its first frame (index.html records it)
    vi.advanceTimersByTime(2700);
    (globalThis as { __barfiSplashShown?: number }).__barfiSplashShown = performance.now();
    s.startSplash();
    s.finishSplash();          // the app is already drawn underneath
    vi.advanceTimersByTime(s.SPLASH_MIN_MS - 100);
    expect(document.getElementById("splash")?.classList.contains("sp-hide"), "still up 3.1 s after it appeared").toBe(false);
    vi.advanceTimersByTime(100 + s.SPLASH_FADE_MS + 100);
    expect(document.getElementById("splash")).toBeNull();
    delete (globalThis as { __barfiSplashShown?: number }).__barfiSplashShown;
  });

  it("waits for the 3D Barfi (up to the cap), then keeps him SPLASH_MIN_MS; the still only after the cap", async () => {
    const s = await load();
    // full motion and WebGL, but the model never arrives (a very weak network)
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    vi.stubGlobal("WebGLRenderingContext", function WebGLRenderingContext() {});
    const canvas = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = (() => ({ getExtension: () => null })) as unknown as typeof canvas;
    try {
      s.startSplash(); s.finishSplash();
      const el = () => document.getElementById("splash");
      vi.advanceTimersByTime(s.SPLASH_MIN_MS + 500);
      expect(el()?.classList.contains("sp-hide"), "does not leave before Barfi appears").toBe(false);
      expect(el()?.classList.contains("sp-still"), "no still before the cap").toBe(false);
      vi.advanceTimersByTime(s.BARFI_WAIT_MS - s.SPLASH_MIN_MS - 500 + 10);
      expect(el()?.classList.contains("sp-still"), "the still after the cap").toBe(true);
      vi.advanceTimersByTime(s.SPLASH_MIN_MS - 100);
      expect(el()?.classList.contains("sp-hide"), "the still stays the minimum").toBe(false);
      vi.advanceTimersByTime(100 + s.SPLASH_FADE_MS + 100);
      expect(el()).toBeNull();
    } finally { HTMLCanvasElement.prototype.getContext = canvas; }
  });

  it("never reads or writes storage, cookies or a 'seen' flag", () => {
    const files = [join(ROOT, "src/splash/splash.ts"), join(ROOT, "src/splash/splashScene.ts")];
    for (const f of files) {
      const code = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      expect(code, f).not.toMatch(/localStorage|sessionStorage|document\.cookie|indexedDB|\bseen\b/i);
    }
    const inline = SPLASH + HTML.slice(HTML.indexOf("<style>"), HTML.indexOf("</style>"));
    expect(inline).not.toMatch(/localStorage|sessionStorage|cookie/);
    // and nothing in the app removes or hides it early
    const offenders = readdirSync(join(ROOT, "src"), { recursive: true, withFileTypes: false }) as string[];
    for (const rel of offenders.filter((p) => /\.(ts|tsx)$/.test(p) && !p.startsWith("splash") && !p.includes("test"))) {
      const code = readFileSync(join(ROOT, "src", rel), "utf8");
      expect(code, rel).not.toMatch(/getElementById\(["']splash["']\)/);
    }
  });

  it("plays again when the Android app comes back after more than a minute, over the app as it was", async () => {
    const s = await load();
    s.startSplash(); s.finishSplash();
    const app = document.getElementById("app")!;
    app.innerHTML = '<main data-screen="lesson-7">mid-lesson</main>';
    vi.advanceTimersByTime(s.SPLASH_MIN_MS + s.SPLASH_FADE_MS + 100);
    expect(document.getElementById("splash")).toBeNull();

    expect(s.shouldReplay(30_000)).toBe(false);
    expect(s.shouldReplay(s.RESUME_REPLAY_MS)).toBe(false);
    expect(s.shouldReplay(s.RESUME_REPLAY_MS + 1)).toBe(true);

    expect(s.replaySplash()).toBe(true);
    const again = document.getElementById("splash")!;
    expect(again).not.toBeNull();
    expect(again.textContent).toContain("Made with ❤️ by Laal Community");
    expect(s.replaySplash(), "one at a time").toBe(false);
    // the learner's place is untouched underneath
    expect(app.innerHTML).toBe('<main data-screen="lesson-7">mid-lesson</main>');
    vi.advanceTimersByTime(s.SPLASH_MIN_MS - 100);
    expect(document.getElementById("splash")?.classList.contains("sp-hide")).toBe(false);
    vi.advanceTimersByTime(100 + s.SPLASH_FADE_MS + 100);
    expect(document.getElementById("splash")).toBeNull();
    expect(app.innerHTML).toBe('<main data-screen="lesson-7">mid-lesson</main>');
  });
});
