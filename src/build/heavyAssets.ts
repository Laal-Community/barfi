// The characters' 3D models and face textures ("3d/saad.glb", "3d/faces/saad-face-grin.jpg"). Owner decision (Dec 23
// 2026): the Android app ships ALL of them inside the APK, with the splash's own 3D, so every character is 3D from the
// first open, offline, with no download after install. asset-manifest.json still lists them with size and SHA-256.
// Paths are relative to the web root, with "/" separators.

/** The splash's own 3D files: always in the APK. */
export const SPLASH_3D = /^3d\/(splash\/|faces\/barfi-splash-face-)/;

/** A character 3D file (not the splash's own); shipped in the APK like everything else. */
export const isHeavyAsset = (rel: string): boolean => /^3d\//.test(rel) && !SPLASH_3D.test(rel);

/** The file the app reads to know what to download: its path, size and SHA-256 (hex), per heavy file. */
export const ASSET_MANIFEST = "asset-manifest.json";
export interface ManifestFile { size: number; sha256: string }
export interface AssetManifest { version: string; files: Record<string, ManifestFile> }
