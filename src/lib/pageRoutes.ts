// The website's public pages and their language addresses. Each language has its own URL (search engines ignore the
// part after #, so /download#ps was never indexed as a Pashto page): the page's main language has the plain address
// and the others add the language after it (/download/ps, /download/en, /privacy/fa), the same scheme as the info
// pages (/about/ps, src/pages). /download and /super are Dari first; /privacy and /terms stay English
// first because that is the address Google's OAuth review and the store listings already use.
// Used by the static page renderers (Node), vercel.json's tests, the sitemap and the app's links. No imports.
export type PageLang = "fa" | "ps" | "en";
export const PAGE_LANGS: readonly PageLang[] = ["fa", "ps", "en"];
export type PublicPage = "download" | "super" | "privacy" | "terms";
export const PUBLIC_PAGE_IDS: readonly PublicPage[] = ["download", "super", "privacy", "terms"];

/** The language each page's plain address (/download) is in. */
export const MAIN_LANG: Record<PublicPage, PageLang> = { download: "fa", super: "fa", privacy: "en", terms: "en" };

export const LANG_DIR: Record<PageLang, "rtl" | "ltr"> = { fa: "rtl", ps: "rtl", en: "ltr" };
/** hreflang / html lang codes, and Open Graph locales. */
export const LANG_TAG: Record<PageLang, string> = { fa: "fa", ps: "ps", en: "en" };
export const OG_LOCALE: Record<PageLang, string> = { fa: "fa_AF", ps: "ps_AF", en: "en_GB" };

/** The page's path for a language, relative to the site root and without slashes: "download", "download/ps". */
export function pagePath(page: PublicPage, lang: PageLang): string {
  return lang === MAIN_LANG[page] ? page : `${page}/${lang}`;
}

/** Every language address of every page. */
export function allPagePaths(): { page: PublicPage; lang: PageLang; path: string }[] {
  return PUBLIC_PAGE_IDS.flatMap((page) => PAGE_LANGS.map((lang) => ({ page, lang, path: pagePath(page, lang) })));
}

/** The main language written out (/download/fa) is sent to the plain address (vercel.json redirects). */
export function prefixedMainPaths(): { from: string; to: string }[] {
  return PUBLIC_PAGE_IDS.map((page) => ({ from: `${page}/${MAIN_LANG[page]}`, to: page }));
}

/** <link rel="alternate" hreflang> for every language of a page, plus x-default (the plain address). */
export function hreflangLinks(page: PublicPage, siteUrl: string): string {
  const url = (l: PageLang) => `${siteUrl}/${pagePath(page, l)}`;
  return [
    ...PAGE_LANGS.map((l) => `<link rel="alternate" hreflang="${LANG_TAG[l]}" href="${url(l)}">`),
    `<link rel="alternate" hreflang="x-default" href="${siteUrl}/${page}">`,
  ].join("\n");
}

/** Which public page and language a pathname is ("/download/ps/" → download, ps), or null. */
export function pageOfPath(pathname: string, base = "/"): { page: PublicPage; lang: PageLang } | null {
  if (!pathname.startsWith(base)) return null;
  const parts = pathname.slice(base.length).split("/").filter(Boolean);
  if (parts[parts.length - 1] === "index.html") parts.pop();
  const [a, b] = parts;
  if (parts.length === 1 && (PUBLIC_PAGE_IDS as readonly string[]).includes(a)) return { page: a as PublicPage, lang: MAIN_LANG[a as PublicPage] };
  if (parts.length === 2 && (PUBLIC_PAGE_IDS as readonly string[]).includes(a) && (PAGE_LANGS as readonly string[]).includes(b)) return { page: a as PublicPage, lang: b as PageLang };
  return null;
}
