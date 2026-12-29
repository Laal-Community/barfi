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
import { INFO_LANGS, INFO_PAGES, infoPath, type InfoPageId } from "../pages/content.ts";
import { MAIN_LANG, PAGE_LANGS, PUBLIC_PAGE_IDS, LANG_TAG, pagePath, type PublicPage } from "../lib/pageRoutes.ts";

export const ROBOTS_FILE = "robots.txt";
export const SITEMAP_FILE = "sitemap.xml";

export interface SitemapPage { path: string; changefreq: "daily" | "weekly" | "monthly" | "yearly"; priority: number; /** Every language address of the same page (hreflang -> path), for <xhtml:link>. */ alternates?: Record<string, string> }

const PAGE_FREQ: Record<PublicPage, SitemapPage["changefreq"]> = { download: "weekly", super: "monthly", privacy: "monthly", terms: "monthly" };
const PAGE_PRIORITY: Record<PublicPage, number> = { download: 0.9, super: 0.7, privacy: 0.3, terms: 0.3 };
const INFO_FREQ: Record<InfoPageId, SitemapPage["changefreq"]> = { about: "monthly", blog: "weekly", ads: "monthly" };
const INFO_PRIORITY: Record<InfoPageId, number> = { about: 0.6, blog: 0.4, ads: 0.3 };

/** Every public, indexable page, relative to the site root ("" is the home page). */
export const PUBLIC_PAGES: readonly SitemapPage[] = [
  { path: "", changefreq: "weekly", priority: 1 },
  // Each public page in each language (src/lib/pageRoutes.ts), with its language alternates.
  ...PUBLIC_PAGE_IDS.flatMap((page) => PAGE_LANGS.map((lang) => ({
    path: pagePath(page, lang),
    changefreq: PAGE_FREQ[page],
    priority: PAGE_PRIORITY[page] - (lang === MAIN_LANG[page] ? 0 : 0.1),
    alternates: { ...Object.fromEntries(PAGE_LANGS.map((l) => [LANG_TAG[l], pagePath(page, l)])), "x-default": page },
  }))),
  // The info pages (src/pages): Dari at /about, Pashto and English at /about/ps, /about/en.
  ...INFO_PAGES.flatMap((page) => INFO_LANGS.map((lang) => ({
    path: infoPath(page, lang),
    changefreq: INFO_FREQ[page],
    priority: INFO_PRIORITY[page] - (lang === "fa" ? 0 : 0.1),
    alternates: { ...Object.fromEntries(INFO_LANGS.map((l) => [l, infoPath(page, l)])), "x-default": infoPath(page, "fa") },
  }))),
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
    ...Object.entries(p.alternates ?? {}).map(([l, path]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${xmlEscape(root + path)}"/>`),
    "  </url>",
  ].join("\n"));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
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
