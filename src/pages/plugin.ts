// Vite plugin for the public info pages (/about, /blog, /ads in Dari, and /…/ps, /…/en): written as static HTML at
// build time (about/index.html, about/ps/index.html, …) and served by the dev and preview servers. Node only.
import type { Plugin, Connect } from "vite";
import { fontFile } from "../legal/plugin.ts";
import { renderInfoPage } from "./render.ts";
import { INFO_LANGS, INFO_PAGES, infoPath, type InfoLang, type InfoPageId } from "./content.ts";

export { INFO_PAGES };

/** The page and language this address is ("/about", "/about/", "/about/ps", "/about/en/index.html"), or null. */
export function infoPageOf(url: string, base = "/"): { page: InfoPageId; lang: InfoLang } | null {
  const path = url.split(/[?#]/)[0];
  if (!path.startsWith(base)) return null;
  const parts = path.slice(base.length).replace(/\/index\.html$/, "").replace(/\/+$/, "").split("/");
  const page = INFO_PAGES.find((p) => p === parts[0]);
  if (!page) return null;
  if (parts.length === 1) return { page, lang: "fa" };
  const lang = INFO_LANGS.find((l) => l !== "fa" && l === parts[1]);
  return lang && parts.length === 2 ? { page, lang } : null;
}

export function infoPages(): Plugin {
  let base = "/";
  let build = false;
  const dev = (): Connect.NextHandleFunction => (req, res, next) => {
    const hit = infoPageOf(req.url ?? "", base);
    if (!hit) return next();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(renderInfoPage(hit.page, hit.lang, { base }));
  };
  const preview = (): Connect.NextHandleFunction => (req, _res, next) => {
    const hit = infoPageOf(req.url ?? "", base);
    if (hit) req.url = `${base}${infoPath(hit.page, hit.lang)}/index.html`;
    next();
  };
  return {
    name: "barfi-info-pages",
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
      for (const page of INFO_PAGES) for (const lang of INFO_LANGS) {
        this.emitFile({ type: "asset", fileName: `${infoPath(page, lang)}/index.html`, source: renderInfoPage(page, lang, { base, fonts }) });
      }
    },
  };
}
