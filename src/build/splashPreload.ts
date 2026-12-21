// Starts the launch splash's 3D code downloading with the page: replaces <!-- splash-modulepreload --> in index.html
// with <link rel="modulepreload"> for the splash scene chunk (src/splash/splashScene.ts) and every chunk it imports
// (three.js, the face controller), all relative to the app's base, so they load in parallel with the main bundle
// instead of one after another once the main bundle has run. Local files only (the Android app has them in the APK).
import type { Plugin } from "vite";

export const SPLASH_PRELOAD_MARK = "<!-- splash-modulepreload -->";

interface ChunkLike { type: "chunk" | "asset"; fileName: string; isEntry?: boolean; facadeModuleId?: string | null; imports?: string[] }

/** The files to modulepreload: the splash scene chunk and its static imports, not the entry (already loading). */
export function splashChunks(bundle: Record<string, ChunkLike>, sceneId = "/src/splash/splashScene.ts"): string[] {
  const chunks = Object.values(bundle).filter((c) => c.type === "chunk");
  const scene = chunks.find((c) => c.facadeModuleId?.replace(/\\/g, "/").endsWith(sceneId));
  if (!scene) return [];
  const byName = new Map(chunks.map((c) => [c.fileName, c]));
  const out: string[] = [];
  const walk = (c: ChunkLike) => {
    if (c.isEntry || out.includes(c.fileName)) return;
    out.push(c.fileName);
    for (const i of c.imports ?? []) { const d = byName.get(i); if (d) walk(d); }
  };
  walk(scene);
  return out;
}

export function preloadLinks(files: string[], base: string): string {
  return files.map((f) => `<link rel="modulepreload" href="${base}${f}" crossorigin fetchpriority="high">`).join("\n  ");
}

export function splashPreload(base: string): Plugin {
  return {
    name: "barfi-splash-preload",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        if (!html.includes(SPLASH_PRELOAD_MARK)) return html;
        const files = ctx.bundle ? splashChunks(ctx.bundle as unknown as Record<string, ChunkLike>) : [];
        return html.replace(SPLASH_PRELOAD_MARK, files.length ? preloadLinks(files, base) : "");
      },
    },
  };
}
