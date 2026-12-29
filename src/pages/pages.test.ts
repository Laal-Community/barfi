import { describe, it, expect } from "vitest";
import { renderInfoPage } from "./render";
import { infoPageOf } from "./plugin";
import { INFO_LANGS, INFO_PAGES, infoPath } from "./content";

describe("info pages", () => {
  it("finds the page and language from the address (Dari is the bare address)", () => {
    expect(infoPageOf("/about")).toEqual({ page: "about", lang: "fa" });
    expect(infoPageOf("/about/")).toEqual({ page: "about", lang: "fa" });
    expect(infoPageOf("/about/ps")).toEqual({ page: "about", lang: "ps" });
    expect(infoPageOf("/blog/en/index.html")).toEqual({ page: "blog", lang: "en" });
    expect(infoPageOf("/ads?x=1")).toEqual({ page: "ads", lang: "fa" });
    expect(infoPageOf("/about/fa")).toBeNull();
    expect(infoPageOf("/about/de")).toBeNull();
    expect(infoPageOf("/learn")).toBeNull();
    expect(infoPageOf("/barfi/about/en", "/barfi/")).toEqual({ page: "about", lang: "en" });
  });

  for (const page of INFO_PAGES) for (const lang of INFO_LANGS) {
    it(`${page} (${lang}): SEO tags, manifest, language toggle and valid structured data`, () => {
      const html = renderInfoPage(page, lang, { base: "/" });
      expect(html).toContain(`<html lang="${lang}" dir="${lang === "en" ? "ltr" : "rtl"}">`);
      expect(html).toContain(`<link rel="canonical" href="https://barfiaf.vercel.app/${infoPath(page, lang)}">`);
      for (const l of INFO_LANGS) expect(html).toContain(`hreflang="${l}" href="https://barfiaf.vercel.app/${infoPath(page, l)}"`);
      expect(html).toContain('hreflang="x-default"');
      expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest">');
      expect(html).toContain('<meta property="og:image" content="https://barfiaf.vercel.app/img/');
      expect(html).toMatch(/<title>[^<]*Barfi \| برف[یي][^<]*<\/title>/);
      expect(html).toContain('class="on"');
      expect(html).toContain("https://github.com/Laal-Community");
      const ld = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
      expect(() => JSON.parse(ld!)).not.toThrow();
    });
  }
});
