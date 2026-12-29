// Vite plugin for the public /download page (static HTML, like the legal pages): written as download/index.html at
// build time and served by the dev and preview servers. Runs only in Node (vite.config.ts).
import type { Plugin, Connect } from "vite";
import { fontFile } from "../legal/plugin.ts";
import { fileURLToPath } from "node:url";
import { renderDownloadPage } from "./render.ts";
import { PAGE_LANGS, pageOfPath, pagePath } from "../lib/pageRoutes.ts";
import type { DownloadLang } from "./content.ts";

/** The page's own script (3D Barfi, newest version, language state), bundled as a separate chunk. */
const HERO_ENTRY = fileURLToPath(new URL("./hero.ts", import.meta.url));

export const DOWNLOAD_PAGE = "download" as const;

export function downloadPage(): Plugin {
  let base = "/";
  let build = false;
  let heroRef = "";
  const hit = (url = "") => { const h = pageOfPath(url.split(/[?#]/)[0], base); return h?.page === DOWNLOAD_PAGE ? (h.lang as DownloadLang) : null; };
  const dev = (): Connect.NextHandleFunction => (req, res, next) => {
    const lang = hit(req.url);
    if (!lang) return next();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(renderDownloadPage({ base, lang, script: `${base}@fs${HERO_ENTRY}` }));
  };
  const preview = (): Connect.NextHandleFunction => (req, _res, next) => { const lang = hit(req.url); if (lang) req.url = `${base}${pagePath(DOWNLOAD_PAGE, lang)}/index.html`; next(); };
  return {
    name: "barfi-download-page",
    configResolved(config) { base = config.base; build = config.command === "build" && process.env.BARFI_ANDROID !== "1"; },
    buildStart() { if (build) heroRef = this.emitFile({ type: "chunk", id: HERO_ENTRY, name: "download-hero" }); },
    configureServer(server) { server.middlewares.use(dev()); },
    configurePreviewServer(server) { server.middlewares.use(preview()); },
    generateBundle() {
      const fonts: { arabic?: string; latin?: string } = {};
      for (const [key, file] of [["arabic", "vazirmatn-arabic-wght-normal.woff2"], ["latin", "vazirmatn-latin-wght-normal.woff2"]] as const) {
        const source = fontFile(file);
        if (source) fonts[key] = base + this.getFileName(this.emitFile({ type: "asset", name: file, source }));
      }
      const script = heroRef ? base + this.getFileName(heroRef) : undefined;
      for (const lang of PAGE_LANGS) this.emitFile({ type: "asset", fileName: `${pagePath(DOWNLOAD_PAGE, lang)}/index.html`, source: renderDownloadPage({ base, fonts, script, lang }) });
    },
  };
}
