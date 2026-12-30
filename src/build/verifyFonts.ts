// Vite plugin: /verify/fonts.css for the public certificate check (public/verify/index.html). The page is plain HTML
// outside the app bundle, so it does not get the app's font from main.tsx; this file is the same @fontsource Vazirmatn
// Variable CSS the app imports (arabic, latin-ext and latin parts, weights 100–900), with each font file emitted next to
// the app's own assets. The page links it, so it shows the app's font when not signed in and on a first visit.
// Runs only in Node (vite.config.ts).
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import type { Plugin } from "vite";

export const VERIFY_FONTS_FILE = "verify/fonts.css";
const DEV_FONT_PREFIX = "verify/fonts/";

function fontsourceCss(): { css: string; dir: string } | null {
  try {
    const require = createRequire(import.meta.url);
    const file = require.resolve("@fontsource-variable/vazirmatn/wght.css");
    return { css: readFileSync(file, "utf8"), dir: file.replace(/wght\.css$/, "files/") };
  } catch { return null; }
}

/** The font file names the CSS uses, in order. */
export function fontNames(css: string): string[] {
  return [...css.matchAll(/url\(\.\/files\/([A-Za-z0-9._-]+\.woff2)\)/g)].map((m) => m[1]);
}

/** The CSS with each ./files/<name> address replaced by urlOf(name). */
export function rewriteFontUrls(css: string, urlOf: (name: string) => string): string {
  return css.replace(/url\(\.\/files\/([A-Za-z0-9._-]+\.woff2)\)/g, (_m, name: string) => `url(${urlOf(name)})`);
}

export function verifyFonts(): Plugin {
  let base = "/";
  const src = fontsourceCss();
  return {
    name: "barfi-verify-fonts",
    configResolved(config) { base = config.base; },
    configureServer(server) {
      if (!src) return;
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "").split("?")[0];
        if (path === `${base}${VERIFY_FONTS_FILE}`) {
          res.setHeader("Content-Type", "text/css; charset=utf-8");
          res.end(rewriteFontUrls(src.css, (n) => `${base}${DEV_FONT_PREFIX}${n}`));
          return;
        }
        if (path.startsWith(`${base}${DEV_FONT_PREFIX}`)) {
          const name = path.slice(`${base}${DEV_FONT_PREFIX}`.length);
          const file = src.dir + name;
          if (fontNames(src.css).includes(name) && existsSync(file)) {
            res.setHeader("Content-Type", "font/woff2");
            res.end(readFileSync(file));
            return;
          }
        }
        next();
      });
    },
    generateBundle() {
      if (!src) return;
      const urls: Record<string, string> = {};
      for (const name of fontNames(src.css)) {
        const file = src.dir + name;
        if (existsSync(file)) urls[name] = base + this.getFileName(this.emitFile({ type: "asset", name, source: readFileSync(file) }));
      }
      const css = rewriteFontUrls(src.css, (n) => urls[n] ?? `${base}${DEV_FONT_PREFIX}${n}`);
      this.emitFile({ type: "asset", fileName: VERIFY_FONTS_FILE, source: `/* Generated at build time (src/build/verifyFonts.ts). */\n${css}` });
    },
  };
}
