import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { canSwapIn, exitDelay, LATE_SWAP_MS, noticeOffset, NOTICE_LOOK_UP_S, SPLASH_FACES, SPLASH_GLB, SPLASH_MIN_MS, wants3D } from "./splash";
import { FACE_SETS, TIMELINES } from "../three/faces";

const ROOT = join(__dirname, "..", "..");
const glbJson = (file: string) => {
  const b = readFileSync(file); const n = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + n).toString("utf8")) as { animations?: { name: string }[]; nodes: { name?: string; mesh?: number; children?: number[] }[]; materials?: { name?: string }[]; extensionsUsed?: string[] };
};

describe("splash timing", () => {
  it("stays at least SPLASH_MIN_MS (about 3.2 s) from page start, and never longer than needed after that", () => {
    expect(SPLASH_MIN_MS).toBeGreaterThanOrEqual(3000);
    expect(SPLASH_MIN_MS).toBeLessThanOrEqual(3500);
    expect(exitDelay(400)).toBe(SPLASH_MIN_MS - 400);
    expect(exitDelay(SPLASH_MIN_MS)).toBe(0);
    expect(exitDelay(9000)).toBe(0); // a slow load: leaves as soon as the app is drawn
  });
  it("plays the notice clip from the top when the 3D is early, and skips in (still showing the look-up) when late", () => {
    expect(noticeOffset(300)).toBe(0);
    const late = noticeOffset(1800);
    expect(late).toBeGreaterThan(0);
    expect(late).toBeLessThan(NOTICE_LOOK_UP_S); // he still lifts his head on screen
  });
  it("never swaps a late model in over the still picture right before leaving", () => {
    expect(canSwapIn(1500, true)).toBe(true);
    expect(canSwapIn(LATE_SWAP_MS + 1, true)).toBe(false);
    expect(canSwapIn(5000, false)).toBe(true); // nothing on screen yet: the 3D is better than nothing
  });
  it("uses the still render of the 3D model without WebGL, with reduced motion, or with data saver", () => {
    expect(wants3D({ webgl: true, reducedMotion: false, saveData: false })).toBe(true);
    expect(wants3D({ webgl: false, reducedMotion: false, saveData: false })).toBe(false);
    expect(wants3D({ webgl: true, reducedMotion: true, saveData: false })).toBe(false);
    expect(wants3D({ webgl: true, reducedMotion: false, saveData: true })).toBe(false);
  });
});

describe("splash assets", () => {
  const file = join(ROOT, "public", SPLASH_GLB);
  it("has the 3D splash model with its two clips and the phone on a bone under the right hand", () => {
    expect(existsSync(file)).toBe(true);
    const j = glbJson(file);
    expect(j.animations?.map((a) => a.name).sort()).toEqual(["splash_idle_1", "splash_notice_1"]);
    const phoneBone = j.nodes.findIndex((n) => n.name === "Phone" && n.mesh === undefined);
    const hand = j.nodes.find((n) => n.name === "mixamorig:RightHand");
    expect(phoneBone).toBeGreaterThan(-1);
    expect(hand?.children).toContain(phoneBone);
    expect(j.materials?.map((m) => m.name)).toEqual(expect.arrayContaining(["phone_back", "phone_screen"]));
    expect(j.extensionsUsed).toContain("EXT_meshopt_compression");
  });
  it("gives every splash clip a face timeline that uses only the faces it loads", () => {
    const set = FACE_SETS.get("barfi-splash");
    expect(set).toBeTruthy();
    for (const clip of ["splash_notice_1", "splash_idle_1"]) {
      const keys = set!.faces![clip];
      expect(keys?.length, clip).toBeGreaterThan(2);
      for (const k of keys) expect(SPLASH_FACES as readonly string[], `${clip} ${k.face}`).toContain(k.face);
    }
    // surprised, then a blink, then a grin when he notices you
    const notice = set!.faces!.splash_notice_1.map((k) => k.face);
    expect(notice.indexOf("surprised")).toBeLessThan(notice.indexOf("grin"));
    for (const f of SPLASH_FACES) {
      expect(TIMELINES.faces_list).toContain(f);
      expect(existsSync(join(ROOT, "public/3d/faces", set!.files![f])), f).toBe(true);
    }
  });
  it("has the still render, and the page's splash has the community footer and respects the safe area", () => {
    expect(existsSync(join(ROOT, "public/img/splash-barfi.webp"))).toBe(true);
    const html = readFileSync(join(ROOT, "index.html"), "utf8");
    const splash = html.slice(html.indexOf('<div id="splash"'), html.indexOf("<!-- Shown until the app starts"));
    expect(splash.replace(/<[^>]+>/g, "")).toContain("Made with ❤️ by Laal Community");
    expect(splash).toContain("img/laal-logo.webp");
    expect(splash).toContain("img/laal-logo.png");
    expect(splash).toContain("img/splash-barfi.webp");
    expect(html).toMatch(/#splash \.sp-foot \{[^}]*var\(--sab, 0px\)/);
  });
});
