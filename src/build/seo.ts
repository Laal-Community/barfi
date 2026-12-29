// Vite plugin: /robots.txt and /sitemap.xml for search engines, written at build time so they always list the public
// pages of this build (and the build date). Served by the dev server too. Without them, Vercel's catch-all rewrite
// answered both with the app shell (index.html), which Google reads as a broken robots file and an invalid sitemap.
//   * robots.txt allows everything except the serverless API, the sign-in bridge (/auth/…) and one-time sign-in codes,
//     and points to the sitemap.
//   * sitemap.xml lists the home page and the legal pages. The study-buddy invite pages (/i/…) are left out: they are
//     personal links and carry <meta name="robots" content="noindex">. The admin page is a view inside the app, not
//     a URL, so there is nothing to list or hide for it beyond the ?view=admin query.
// Runs only in Node (vite.config.ts); nothing here ships to the browser.
import type { Plugin } from "vite";
import { SITE_URL } from "../legal/content.ts";
import { LEGAL_PAGES } from "../legal/plugin.ts";

export const ROBOTS_FILE = "robots.txt";
export const SITEMAP_FILE = "sitemap.xml";

export interface SitemapPage { path: string; changefreq: "daily" | "weekly" | "monthly" | "yearly"; priority: number }

/** Every public, indexable page, relative to the site root ("" is the home page). */
export const PUBLIC_PAGES: readonly SitemapPage[] = [
  { path: "", changefreq: "weekly", priority: 1 },
  { path: "download", changefreq: "weekly", priority: 0.9 },
  { path: "super", changefreq: "monthly", priority: 0.7 },
  { path: "about", changefreq: "monthly", priority: 0.6 },
  { path: "about/ps", changefreq: "monthly", priority: 0.5 },
  { path: "about/en", changefreq: "monthly", priority: 0.5 },
  { path: "blog", changefreq: "weekly", priority: 0.4 },
  { path: "ads", changefreq: "monthly", priority: 0.3 },
  ...LEGAL_PAGES.map((p) => ({ path: p, changefreq: "monthly" as const, priority: 0.3 })),
];

/** Paths crawlers are asked to skip (relative to the base path). */
export const DISALLOWED = ["api/", "auth/", "*?code=", "*?view=admin"] as const;

/** The site's address with its base path and a trailing slash, e.g. "https://barfiaf.vercel.app/". */
export function siteRoot(origin: string, base = "/"): string {
  const o = origin.trim().replace(/\/+$/, "");
  const b = `/${base.replace(/^\/+|\/+$/g, "")}/`.replace(/\/+/g, "/");
  return `${o}${b}`;
}

export function robotsTxt(root: string, base = "/"): string {
  const b = `/${base.replace(/^\/+|\/+$/g, "")}/`.replace(/\/+/g, "/");
  return [
    "# Barfi: robots rules (generated at build time by src/build/seo.ts).",
    "User-agent: *",
    `Allow: ${b}`,
    ...DISALLOWED.map((p) => `Disallow: ${b}${p}`),
    "",
    `Sitemap: ${root}${SITEMAP_FILE}`,
    "",
  ].join("\n");
}

const xmlEscape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** The sitemap for these pages; `lastmod` is a YYYY-MM-DD date (the build date). */
export function sitemapXml(root: string, lastmod: string, pages: readonly SitemapPage[] = PUBLIC_PAGES): string {
  const urls = pages.map((p) => [
    "  <url>",
    `    <loc>${xmlEscape(root + p.path)}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    `    <changefreq>${p.changefreq}</changefreq>`,
    `    <priority>${p.priority.toFixed(1)}</priority>`,
    "  </url>",
  ].join("\n"));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/** SITE_URL (env) overrides the public address, e.g. for a mirror; otherwise the Vercel site. */
export function seoFiles(env: Record<string, string | undefined>): Plugin {
  let base = "/";
  const origin = () => (env.SITE_URL?.trim() && /^https?:\/\/[A-Za-z0-9.-]+(?::\d+)?\/?$/.test(env.SITE_URL.trim()) ? env.SITE_URL.trim() : SITE_URL);
  const files = () => {
    const root = siteRoot(origin(), base);
    return { [ROBOTS_FILE]: robotsTxt(root, base), [SITEMAP_FILE]: sitemapXml(root, new Date().toISOString().slice(0, 10)) };
  };
  return {
    name: "barfi-seo-files",
    configResolved(config) { base = config.base; },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "").split("?")[0];
        const name = path === `${base}${ROBOTS_FILE}` ? ROBOTS_FILE : path === `${base}${SITEMAP_FILE}` ? SITEMAP_FILE : null;
        if (!name) return next();
        res.setHeader("Content-Type", name === ROBOTS_FILE ? "text/plain; charset=utf-8" : "application/xml; charset=utf-8");
        res.end(files()[name]);
      });
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(files())) this.emitFile({ type: "asset", fileName, source });
    },
  };
}
