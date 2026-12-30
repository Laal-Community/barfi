// robots.txt, sitemap.xml and the home page's search metadata (src/build/seo.ts, index.html, vercel.json).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { robotsTxt, sitemapXml, siteRoot, PUBLIC_PAGES, ROBOTS_FILE, SITEMAP_FILE } from "./seo";
import { swNavigateDenylist } from "./swDenylist";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

describe("siteRoot", () => {
  it("joins the origin and the base path with one slash each", () => {
    expect(siteRoot("https://barfiaf.vercel.app")).toBe("https://barfiaf.vercel.app/");
    expect(siteRoot("https://barfiaf.vercel.app/", "/")).toBe("https://barfiaf.vercel.app/");
    expect(siteRoot("https://example.github.io", "/barfi/")).toBe("https://example.github.io/barfi/");
    expect(siteRoot("https://example.github.io/", "barfi")).toBe("https://example.github.io/barfi/");
  });
});

describe("robots.txt", () => {
  const txt = robotsTxt("https://barfiaf.vercel.app/");
  it("allows the site, keeps crawlers out of the API, the sign-in bridge, sign-in codes and the admin view", () => {
    expect(txt).toMatch(/^User-agent: \*$/m);
    expect(txt).toMatch(/^Allow: \/$/m);
    for (const p of ["/api/", "/auth/", "/*?code=", "/*?view=admin"]) expect(txt).toContain(`Disallow: ${p}\n`);
    expect(txt).not.toMatch(/^Disallow: \/$/m);
  });
  it("points to the sitemap with a full address", () => {
    expect(txt).toMatch(/^Sitemap: https:\/\/barfiaf\.vercel\.app\/sitemap\.xml$/m);
  });
  it("follows a sub-path base", () => {
    const sub = robotsTxt("https://example.github.io/barfi/", "/barfi/");
    expect(sub).toContain("Allow: /barfi/\n");
    expect(sub).toContain("Disallow: /barfi/api/\n");
    expect(sub).toContain("Sitemap: https://example.github.io/barfi/sitemap.xml");
  });
});

describe("sitemap.xml", () => {
  const xml = sitemapXml("https://barfiaf.vercel.app/", "2026-12-21");
  it("is a sitemaps.org urlset with the home page and the legal pages", () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">')).toBe(true);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const r = "https://barfiaf.vercel.app/";
    expect(locs).toEqual([r, ...["download", "download/ps", "download/en", "super", "super/ps", "super/en", "privacy/fa", "privacy/ps", "privacy", "terms/fa", "terms/ps", "terms", "about", "about/ps", "about/en", "blog", "blog/ps", "blog/en", "ads", "ads/ps", "ads/en"].map((p) => r + p)]);
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="ps" href="https://barfiaf.vercel.app/download/ps"/>');
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="x-default" href="https://barfiaf.vercel.app/privacy"/>');
    expect(xml.match(/<lastmod>2026-12-21<\/lastmod>/g)).toHaveLength(PUBLIC_PAGES.length);
    expect(xml).toContain("<priority>1.0</priority>");
  });
  it("leaves out personal invite links, which are noindex", () => {
    expect(xml).not.toContain("/i");
    expect(read("public/i/index.html")).toContain('<meta name="robots" content="noindex, nofollow">');
  });
  it("escapes XML in addresses", () => {
    expect(sitemapXml("https://x.test/", "2026-01-01", [{ path: "a?b=1&c=2", changefreq: "daily", priority: 0.5 }])).toContain("<loc>https://x.test/a?b=1&amp;c=2</loc>");
  });
});

describe("serving", () => {
  it("Vercel never answers robots.txt or sitemap.xml with the app shell, and sends their content types", () => {
    const v: { rewrites: { source: string; destination: string }[]; headers: { source: string; headers: { key: string; value: string }[] }[] } = JSON.parse(read("vercel.json"));
    const rx = new RegExp(`^${v.rewrites.find((r) => r.destination === "/index.html")!.source}$`);
    expect(rx.test(`/${ROBOTS_FILE}`)).toBe(false);
    expect(rx.test(`/${SITEMAP_FILE}`)).toBe(false);
    expect(rx.test("/robots.txt.bak")).toBe(true);
    expect(rx.test("/learn")).toBe(true);
    const type = (src: string) => v.headers.find((h) => h.source === src)?.headers.find((h) => h.key === "Content-Type")?.value;
    expect(type("/robots.txt")).toMatch(/^text\/plain/);
    expect(type("/sitemap.xml")).toMatch(/^application\/xml/);
  });
  it("the service worker leaves them to the network", () => {
    const deny = swNavigateDenylist("/", [ROBOTS_FILE, SITEMAP_FILE]);
    expect(deny.some((r) => r.test("/robots.txt"))).toBe(true);
    expect(deny.some((r) => r.test("/sitemap.xml"))).toBe(true);
    expect(deny.some((r) => r.test("/"))).toBe(false);
    expect(read("vite.config.ts")).toMatch(/ROBOTS_FILE, SITEMAP_FILE\]\)/);
  });
});

describe("index.html search metadata", () => {
  const html = read("index.html");
  it("has a canonical link to the public site", () => {
    expect(html).toContain('<link rel="canonical" href="https://barfiaf.vercel.app/">');
  });
  it("has valid JSON-LD describing the website, the app and Laal Community", () => {
    const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(m).not.toBeNull();
    const data = JSON.parse(m![1]) as { "@context": string; "@graph": { "@type": string | string[]; [k: string]: unknown }[] };
    expect(data["@context"]).toBe("https://schema.org");
    const types = data["@graph"].map((n) => n["@type"]);
    expect(types).toEqual(expect.arrayContaining(["WebSite", "MobileApplication", "EducationalOrganization"]));
    const site = data["@graph"].find((n) => n["@type"] === "WebSite")!;
    expect(site.url).toBe("https://barfiaf.vercel.app/");
    expect(site.inLanguage).toEqual(["fa", "ps"]);
  });
});
