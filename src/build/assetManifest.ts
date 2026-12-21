// Build step (vite.config.ts): writes asset-manifest.json (every heavy file's size and SHA-256, src/build/heavyAssets.ts)
// into the build, for the Android app's background download (src/lib/assetStore.ts) to fetch only what changed. The
// website serves the files and the manifest; the Android build (BARFI_ANDROID=1) then leaves the heavy files out of
// its own copy, so they are not in the APK.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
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
        if (opts.android) for (const rel of Object.keys(m.files)) rmSync(join(outDir, rel));
        const mb = (Object.values(m.files).reduce((a, f) => a + f.size, 0) / 1048576).toFixed(1);
        config.logger.info(`asset-manifest.json: ${Object.keys(m.files).length} files, ${mb} MB${opts.android ? " (left out of the Android app, downloaded on first open)" : ""}`);
      },
    },
  };
}
