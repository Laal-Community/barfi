import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { isHeavyAsset } from "./heavyAssets";
import { checkBundle, remoteAssetUrls, SPLASH_REQUIRED, CHARACTER_3D_REQUIRED } from "./offlineAssets";
import { manifestFor } from "./assetManifest";

const ROOT = join(__dirname, "..", "..");
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));

describe("what the Android app ships", () => {
  it("ships the splash's 3D and every character's 3D (all in the APK)", () => {
    for (const f of CHARACTER_3D_REQUIRED) expect(existsSync(join(ROOT, "public", f)), f).toBe(true);
    for (const f of SPLASH_REQUIRED) expect(isHeavyAsset(f), f).toBe(false);
    for (const f of ["3d/barfi.glb", "3d/saad.glb", "3d/gulnaz.glb", "3d/zaid.glb", "3d/aida.glb", "3d/faces/barfi-face-grin.jpg", "3d/faces/aida-face-normal.jpg"]) expect(isHeavyAsset(f), f).toBe(true);
    for (const f of ["img/char-saad.webp", "img/barfi-wave.webp", "sfx/correct.mp3", "fonts/splash/splash-inter-600.woff2", "assets/three.module-x.js"]) expect(isHeavyAsset(f), f).toBe(false);
    for (const f of SPLASH_REQUIRED) expect(existsSync(join(ROOT, "public", f)), f).toBe(true);
  });
  it("lists every heavy file in the manifest with its size and SHA-256", () => {
    const m = manifestFor(join(ROOT, "public"), "test");
    const heavy = walk(join(ROOT, "public", "3d")).map((f) => f.slice(join(ROOT, "public").length + 1).split("\\").join("/")).filter(isHeavyAsset);
    expect(Object.keys(m.files).sort()).toEqual(heavy.sort());
    for (const f of Object.values(m.files)) { expect(f.size).toBeGreaterThan(0); expect(f.sha256).toMatch(/^[0-9a-f]{64}$/); }
  });
  it("never loads an asset from another site or a CDN (sources and index.html)", () => {
    const files = [join(ROOT, "index.html"), ...walk(join(ROOT, "src")).filter((f) => /\.(tsx?|css)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.includes(`${join("src", "build", "offlineAssets.ts")}`))];
    const bad = files.flatMap((f) => remoteAssetUrls(readFileSync(f, "utf8")).map((u) => `${f.slice(ROOT.length + 1)}: ${u}`));
    expect(bad).toEqual([]);
  });
  it("catches a remote asset URL, a missing splash file and a character 3D missing from the APK", () => {
    expect(remoteAssetUrls('fetch("https://barfiaf.vercel.app/3d/saad.glb")')).toHaveLength(1);
    expect(remoteAssetUrls('x("https://www.gstatic.com/draco/v1/decoders/")')).toHaveLength(1);
    expect(remoteAssetUrls('<meta property="og:image" content="https://barfiaf.vercel.app/img/og-card.png">')).toHaveLength(0);
    expect(remoteAssetUrls('const u = `${base}3d/saad.glb`;')).toHaveLength(0);
    const files = ["index.html", "3d/saad.glb", "assets/index-a.js"];
    const problems = checkBundle(files, (f) => (f === "assets/index-a.js" ? 'load("https://cdn.example.com/x.glb")' : ""), { android: true }).map((p) => p.problem);
    expect(problems).toEqual(expect.arrayContaining(["splash file missing", "splash chunk missing", "character 3D missing from the APK", "remote asset URL: https://cdn.example.com/x.glb"]));
  });
});

describe("teaching examples in lessons", () => {
  it("ignores example hosts shown as code in lessons, still catches real remote assets", async () => {
    const { remoteAssetUrls } = await import("./offlineAssets");
    expect(remoteAssetUrls('"<img src=\\"https://barfi.af/logo.png\\">"')).toEqual([]);
    expect(remoteAssetUrls("fetch('https://cdn.example.com/x.png')")).toHaveLength(1);
    expect(remoteAssetUrls("fetch('https://barfiaf.vercel.app/3d/barfi.glb')")).toHaveLength(1);
  });
});
