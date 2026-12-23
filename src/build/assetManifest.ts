// Build step (vite.config.ts): writes asset-manifest.json (every character 3D file's size and SHA-256,
// src/build/heavyAssets.ts) into the build. The Android build (BARFI_ANDROID=1) keeps every file: all the characters'
// 3D ships inside the APK (owner decision, Dec 23 2026).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import { ASSET_MANIFEST, isHeavyAsset, type AssetManifest } from "./heavyAssets.ts";

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));

export function manifestFor(outDir: string, version: string): AssetManifest {
  const files: AssetManifest["files"] = {};
  for (const abs of walk(outDir).sort()) {
    const rel = relative(outDir, abs).split(sep).join("/");
    if (!isHeavyAsset(rel)) continue;
    const bytes = readFileSync(abs);
    files[rel] = { size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
  }
  return { version, files };
}

export function assetManifest(opts: { version: string; android: boolean }): Plugin {
  let config: ResolvedConfig;
  return {
    name: "barfi-asset-manifest",
    apply: "build",
    configResolved(c) { config = c; },
    closeBundle: {
      order: "post",
      handler() {
        const outDir = config.build.outDir.startsWith("/") ? config.build.outDir : join(config.root, config.build.outDir);
        try { statSync(join(outDir, "3d")); } catch { return; }
        const m = manifestFor(outDir, opts.version);
        writeFileSync(join(outDir, ASSET_MANIFEST), JSON.stringify(m));
        const mb = (Object.values(m.files).reduce((a, f) => a + f.size, 0) / 1048576).toFixed(1);
        config.logger.info(`asset-manifest.json: ${Object.keys(m.files).length} files, ${mb} MB${opts.android ? " (all inside the Android app)" : ""}`);
      },
    },
  };
}
