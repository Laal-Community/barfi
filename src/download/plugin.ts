// Vite plugin for the public /download page (static HTML, like the legal pages): written as download/index.html at
// build time and served by the dev and preview servers. Runs only in Node (vite.config.ts).
import type { Plugin, Connect } from "vite";
import { fontFile } from "../legal/plugin.ts";
import { renderDownloadPage } from "./render.ts";

export const DOWNLOAD_PAGE = "download";

export function downloadPage(): Plugin {
  let base = "/";
  const hit = (url = "") => { const p = url.split(/[?#]/)[0]; return p === `${base}${DOWNLOAD_PAGE}` || p === `${base}${DOWNLOAD_PAGE}/` || p === `${base}${DOWNLOAD_PAGE}/index.html`; };
  const dev = (): Connect.NextHandleFunction => (req, res, next) => {
    if (!hit(req.url)) return next();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(renderDownloadPage({ base }));
  };
  const preview = (): Connect.NextHandleFunction => (req, _res, next) => { if (hit(req.url)) req.url = `${base}${DOWNLOAD_PAGE}/index.html`; next(); };
  return {
    name: "barfi-download-page",
    configResolved(config) { base = config.base; },
    configureServer(server) { server.middlewares.use(dev()); },
    configurePreviewServer(server) { server.middlewares.use(preview()); },
    generateBundle() {
      const fonts: { arabic?: string; latin?: string } = {};
      for (const [key, file] of [["arabic", "vazirmatn-arabic-wght-normal.woff2"], ["latin", "vazirmatn-latin-wght-normal.woff2"]] as const) {
        const source = fontFile(file);
        if (source) fonts[key] = base + this.getFileName(this.emitFile({ type: "asset", name: file, source }));
      }
      this.emitFile({ type: "asset", fileName: `${DOWNLOAD_PAGE}/index.html`, source: renderDownloadPage({ base, fonts }) });
    },
  };
}
