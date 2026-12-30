// Checks that a build can run the launch splash and show every character offline, from its own files only (the
// Android app's bundle: scripts/check-offline-assets.ts after `npm run build:android`; the tests run the same checks
// on the sources). Pure functions over file lists and text, so they need no build to test.

/** An absolute URL (another site, a CDN, the website itself) pointing at an asset file. */
export const REMOTE_ASSET = /(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?\/[^\s"'`)<>]*\.(?:glb|gltf|bin|jpe?g|png|webp|avif|ktx2|basis|mp3|ogg|wav|m4a|woff2?|ttf|otf|wasm)\b/gi;
/** Known CDNs for 3D decoders and fonts that must never be used (everything ships with the app). */
export const CDN = /\b(?:gstatic\.com\/draco|unpkg\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|raw\.githubusercontent\.com)\b/gi;

/** Hosts used only as example text inside lessons (e.g. the SEO lessons' <img src="https://barfi.af/logo.png">);
 *  they are shown to the learner as code, never loaded. */
export const TEACHING_EXAMPLE_HOSTS = ["barfi.af"];
const isTeachingExample = (u: string) => {
  const host = /^(?:https?:)?\/\/([^/:]+)/i.exec(u)?.[1]?.toLowerCase() ?? "";
  return TEACHING_EXAMPLE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
};

/** Remote asset URLs in a piece of code or HTML. Link-preview meta tags (og:image) and search engines' structured data
 *  (application/ld+json) name the website's pictures but are never loaded by the app. */
export function remoteAssetUrls(text: string): string[] {
  const t = text.replace(/<meta\b[^>]*>/gi, "").replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");
  return [...(t.match(REMOTE_ASSET) ?? []).filter((u) => !isTeachingExample(u)), ...(t.match(CDN) ?? [])];
}

/** What must be inside the APK for the splash to play offline on the very first launch. */
export const SPLASH_REQUIRED = [
  "3d/splash/barfi-splash.glb",
  ...["neutral", "blink", "surprised", "smile", "smile_blink", "grin", "grin_blink"].map((f) => `3d/faces/barfi-splash-face-${f}.jpg`),
  "img/splash-barfi.webp",
];
/** Every character's 3D model and faces the Android app must carry inside the APK (owner decision, Dec 23 2026). */
export const CHARACTERS_3D = ["barfi", "saad", "zaid", "gulnaz", "aida"];
export const CHARACTER_FACES = ["neutral", "blink", "smile", "smile_blink", "grin", "grin_blink", "laugh", "sad", "sad_blink", "surprised"];
export const CHARACTER_3D_REQUIRED = CHARACTERS_3D.flatMap((c) => [`3d/${c}.glb`, ...CHARACTER_FACES.map((f) => `3d/faces/${c}-face-${f}.jpg`)]);
/** Chunk name prefixes (assets/<name>-<hash>.js) the splash's 3D needs. */
export const SPLASH_CHUNKS = ["splashScene", "three.module", "faceController"];

/** JSON files that only record where a shipped file came from (never read by the app): the asset manifest and the
 *  Laal font's metadata, whose `source` names the release the self-hosted woff2 was copied from. */
export const PROVENANCE_ONLY = ["asset-manifest.json", "fonts/laal/laal-font.json"];

export interface BundleProblem { file: string; problem: string }

/**
 * Problems in a built bundle (`files`: every path relative to its root; `read` gives a text file's content): splash
 * files missing, any character 3D missing from the APK (android), the character pictures missing, or a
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
  if (opts.android) {
    for (const f of CHARACTER_3D_REQUIRED) if (!has.has(f)) out.push({ file: f, problem: "character 3D missing from the APK" });
    const m = files.includes("asset-manifest.json") ? (JSON.parse(read("asset-manifest.json")) as { files?: Record<string, unknown> }).files ?? {} : {};
    for (const f of Object.keys(m)) if (!has.has(f)) out.push({ file: f, problem: "character 3D missing from the APK" });
  }
  for (const f of files.filter((x) => /\.(html|js|css|json)$/.test(x) && !PROVENANCE_ONLY.includes(x) && !/^(privacy|terms)\//.test(x))) {
    for (const u of remoteAssetUrls(read(f))) out.push({ file: f, problem: `remote asset URL: ${u}` });
  }
  return out;
}
