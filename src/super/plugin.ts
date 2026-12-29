// Vite plugin for the public /super page (static HTML, like /download): written as super/index.html at build time
// and served by the dev and preview servers. Runs only in Node (vite.config.ts).
import type { Plugin, Connect } from "vite";
import { fontFile } from "../legal/plugin.ts";
import { renderSuperPage } from "./render.ts";
import { SUPER_PAGE } from "./content.ts";

export { SUPER_PAGE };

export function superPage(): Plugin {
  let base = "/";
  let build = false;
  const hit = (url = "") => { const p = url.split(/[?#]/)[0]; return p === `${base}${SUPER_PAGE}` || p === `${base}${SUPER_PAGE}/` || p === `${base}${SUPER_PAGE}/index.html`; };
  const dev = (): Connect.NextHandleFunction => (req, res, next) => {
    if (!hit(req.url)) return next();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(renderSuperPage({ base }));
  };
  const preview = (): Connect.NextHandleFunction => (req, _res, next) => { if (hit(req.url)) req.url = `${base}${SUPER_PAGE}/index.html`; next(); };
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
      this.emitFile({ type: "asset", fileName: `${SUPER_PAGE}/index.html`, source: renderSuperPage({ base, fonts }) });
    },
  };
}
