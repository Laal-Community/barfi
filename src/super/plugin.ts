// Vite plugin for the public /super page (static HTML, like /download): written as super/index.html at build time
// and served by the dev and preview servers. Runs only in Node (vite.config.ts).
import type { Plugin, Connect } from "vite";
import { fontFile } from "../legal/plugin.ts";
import { renderSuperPage } from "./render.ts";
import { SUPER_PAGE, type SuperLang } from "./content.ts";
import { PAGE_LANGS, pageOfPath, pagePath } from "../lib/pageRoutes.ts";

export { SUPER_PAGE };

export function superPage(): Plugin {
  let base = "/";
  let build = false;
  const hit = (url = "") => { const h = pageOfPath(url.split(/[?#]/)[0], base); return h?.page === SUPER_PAGE ? (h.lang as SuperLang) : null; };
  const dev = (): Connect.NextHandleFunction => (req, res, next) => {
    const lang = hit(req.url);
    if (!lang) return next();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(renderSuperPage({ base, lang }));
  };
  const preview = (): Connect.NextHandleFunction => (req, _res, next) => { const lang = hit(req.url); if (lang) req.url = `${base}${pagePath(SUPER_PAGE, lang)}/index.html`; next(); };
  return {
    name: "barfi-super-page",
    configResolved(config) { base = config.base; build = config.command === "build" && process.env.BARFI_ANDROID !== "1"; },
    configureServer(server) { server.middlewares.use(dev()); },
    configurePreviewServer(server) { server.middlewares.use(preview()); },
    generateBundle() {
      if (!build) return;
      const fonts: { arabic?: string; latin?: string } = {};
      for (const [key, file] of [["arabic", "vazirmatn-arabic-wght-normal.woff2"], ["latin", "vazirmatn-latin-wght-normal.woff2"]] as const) {
        const source = fontFile(file);
        if (source) fonts[key] = base + this.getFileName(this.emitFile({ type: "asset", name: file, source }));
      }
      for (const lang of PAGE_LANGS) this.emitFile({ type: "asset", fileName: `${pagePath(SUPER_PAGE, lang)}/index.html`, source: renderSuperPage({ base, fonts, lang }) });
    },
  };
}
