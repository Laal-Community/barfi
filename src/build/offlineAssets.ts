// Checks that a build can run the launch splash and show every character offline, from its own files only (the
// Android app's bundle: scripts/check-offline-assets.ts after `npm run build:android`; the tests run the same checks
// on the sources). Pure functions over file lists and text, so they need no build to test.
import { isHeavyAsset } from "./heavyAssets.ts";

/** An absolute URL (another site, a CDN, the website itself) pointing at an asset file. */
export const REMOTE_ASSET = /(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?\/[^\s"'`)<>]*\.(?:glb|gltf|bin|jpe?g|png|webp|avif|ktx2|basis|mp3|ogg|wav|m4a|woff2?|ttf|otf|wasm)\b/gi;
/** Known CDNs for 3D decoders and fonts that must never be used (everything ships with the app). */
export const CDN = /\b(?:gstatic\.com\/draco|unpkg\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|raw\.githubusercontent\.com)\b/gi;

/** Remote asset URLs in a piece of code or HTML. Link-preview meta tags (og:image) and search engines' structured data
 *  (application/ld+json) name the website's pictures but are never loaded by the app. */
export function remoteAssetUrls(text: string): string[] {
  const t = text.replace(/<meta\b[^>]*>/gi, "").replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");
  return [...(t.match(REMOTE_ASSET) ?? []), ...(t.match(CDN) ?? [])];
}

/** What must be inside the APK for the splash to play offline on the very first launch. */
export const SPLASH_REQUIRED = [
  "3d/splash/barfi-splash.glb",
  ...["neutral", "blink", "surprised", "smile", "smile_blink", "grin", "grin_blink"].map((f) => `3d/faces/barfi-splash-face-${f}.jpg`),
  "img/splash-barfi.webp",
];
/** Chunk name prefixes (assets/<name>-<hash>.js) the splash's 3D needs. */
export const SPLASH_CHUNKS = ["splashScene", "three.module", "faceController"];

export interface BundleProblem { file: string; problem: string }

/**
 * Problems in a built bundle (`files`: every path relative to its root; `read` gives a text file's content): splash
 * files missing, a heavy file shipped when it should be downloaded (android), the character pictures missing, or a
 * remote asset URL in its HTML, JS or CSS.
 */
export function checkBundle(files: string[], read: (rel: string) => string, opts: { android: boolean }): BundleProblem[] {
  const out: BundleProblem[] = [];
  const has = new Set(files);
  for (const f of SPLASH_REQUIRED) if (!has.has(f)) out.push({ file: f, problem: "splash file missing" });
  for (const c of SPLASH_CHUNKS) if (!files.some((f) => new RegExp(`^assets/${c.replace(".", "\\.")}-[\\w-]+\\.js$`).test(f))) out.push({ file: `assets/${c}-*.js`, problem: "splash chunk missing" });
  if (!files.some((f) => /^fonts\/splash\/.+\.woff2$/.test(f))) out.push({ file: "fonts/splash/*.woff2", problem: "splash fonts missing" });
  for (const who of ["barfi-wave", "char-saad", "char-zaid", "char-gulnaz", "char-aida"]) if (!has.has(`img/${who}.webp`)) out.push({ file: `img/${who}.webp`, problem: "character picture missing" });
  if (!has.has("asset-manifest.json")) out.push({ file: "asset-manifest.json", problem: "asset manifest missing" });
  if (opts.android) for (const f of files) if (isHeavyAsset(f)) out.push({ file: f, problem: "heavy file shipped in the APK (it downloads after install)" });
  for (const f of files.filter((x) => /\.(html|js|css|json)$/.test(x) && x !== "asset-manifest.json" && !/^(privacy|terms)\//.test(x))) {
    for (const u of remoteAssetUrls(read(f))) out.push({ file: f, problem: `remote asset URL: ${u}` });
  }
  return out;
}
