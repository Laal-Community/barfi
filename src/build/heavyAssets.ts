// Which files the Android app does NOT ship inside the APK (to keep its download small) but downloads in the
// background on first open and keeps on the phone (src/lib/assetStore.ts): the characters' 3D models and face
// textures. Everything else ships in the APK, including all the launch splash needs to play offline on the very first
// launch (its 3D Barfi, his splash faces, the splash fonts, three.js and the splash scene code) and the characters'
// 2D pictures (img/char-*.webp, the mascot art), shown standing still until the 3D has arrived.
// Paths are relative to the web root, with "/" separators: "3d/saad.glb", "3d/faces/saad-face-grin.jpg".

/** The splash's own 3D files: always in the APK. */
export const SPLASH_3D = /^3d\/(splash\/|faces\/barfi-splash-face-)/;

/** A file the Android app downloads after install instead of shipping it. */
export const isHeavyAsset = (rel: string): boolean => /^3d\//.test(rel) && !SPLASH_3D.test(rel);

/** The file the app reads to know what to download: its path, size and SHA-256 (hex), per heavy file. */
export const ASSET_MANIFEST = "asset-manifest.json";
export interface ManifestFile { size: number; sha256: string }
export interface AssetManifest { version: string; files: Record<string, ManifestFile> }
