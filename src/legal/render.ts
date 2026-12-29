// Renders a legal document (src/legal/content.ts) to a complete static HTML page, one language per address
// (/privacy in English, /fa/privacy, /ps/privacy; src/lib/pageRoutes.ts), in the look of the /download page: a
// contents card, one card per section, links to the other languages and pages, and search metadata.
// Used at build time by src/legal/plugin.ts; nothing here runs in the browser.
import { CONTACT_EMAIL, EFFECTIVE_DATE, LEGAL_CHROME, LEGAL_DOCS, SITE_URL, type LegalDocId, type LegalLang, type LegalSection } from "./content.ts";
import { LANG_DIR, MAIN_LANG, OG_LOCALE, PAGE_LANGS, hreflangLinks, pagePath } from "../lib/pageRoutes.ts";

export interface RenderOptions {
  /** The app's base path ("/" on Vercel, "/barfi/" on GitHub Pages). */
  base: string;
  /** Built URLs of the Vazirmatn font files, when available (Arabic script and Latin). */
  fonts?: { arabic?: string; latin?: string };
  /** The language of this page; the page's main language (English) when left out. */
  lang?: LegalLang;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Escape text, then turn email addresses and https:// links into links (trailing punctuation stays outside). */
export function linkify(text: string): string {
  return escapeHtml(text).replace(/(https:\/\/[^\s<]+[^\s<.,;:!?)\]،؛])|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, (m, url: string | undefined) =>
    url ? `<a href="${url}" dir="ltr">${url}</a>` : `<a href="mailto:${m}" dir="ltr">${m}</a>`);
}

function section(s: LegalSection, i: number): string {
  const ps = (list?: string[]) => (list ?? []).map((p) => `<p>${linkify(p)}</p>`).join("");
  const ul = s.list?.length ? `<ul>${s.list.map((li) => `<li>${linkify(li)}</li>`).join("")}</ul>` : "";
  return `<section class="card sec" id="s${i + 1}"><h2>${escapeHtml(s.heading)}</h2>${ps(s.p)}${ul}${ps(s.after)}</section>`;
}

/** Search descriptions, per document and language. */
const DESCRIPTION: Record<LegalDocId, Record<LegalLang, string>> = {
  privacy: {
    en: "How Barfi, the app for learning programming, English, German and Turkish in Dari and Pashto, collects, uses and protects your information, including Google user data and purchases.",
    fa: "برفی چه معلوماتی از شما جمع می‌کند، چرا، با چه کسی شریک می‌سازد و چطور از آن محافظت می‌کند؛ به شمول معلومات حساب گوگل و خرید سوپر برفی.",
    ps: "برفي له تاسو کوم معلومات راټولوي، ولې، له چا سره یې شریکوي او څنګه یې ساتي؛ د ګوګل حساب معلومات او د سوپر برفي پېرود هم پکې.",
  },
  terms: {
    en: "The terms for using Barfi, the app for learning programming, English, German and Turkish in Dari and Pashto: your account, fair use, Barfi Super (99 AFN for 30 days) and purchases.",
    fa: "شرایط استفاده از برفی: حساب شما، استفادهٔ درست، سوپر برفی (۹۹ افغانی برای ۳۰ روز)، خریدها و محتوای آموزشی.",
    ps: "د برفي د کارونې شرطونه: ستاسو حساب، سمه کارونه، سوپر برفي (۹۹ افغانۍ د ۳۰ ورځو لپاره)، پېرودنې او زده‌کړیز محتوا.",
  },
};
const CONTENTS: Record<LegalLang, string> = { en: "Contents", fa: "فهرست", ps: "لړلیک" };
const UPDATED: Record<LegalLang, string> = { en: "Updated", fa: "به‌روز شده", ps: "تازه شوی" };
const DOWNLOAD: Record<LegalLang, string> = { en: "Download Barfi", fa: "دانلود برفی", ps: "برفي ډاونلوډ" };
const SUPER: Record<LegalLang, string> = { en: "Barfi Super", fa: "سوپر برفی", ps: "سوپر برفي" };

export function renderLegalPage(id: LegalDocId, opts: RenderOptions): string {
  const doc = LEGAL_DOCS[id];
  const lang: LegalLang = opts.lang ?? (MAIN_LANG[id] as LegalLang);
  const v = doc[lang], chrome = LEGAL_CHROME[lang];
  const other: LegalDocId = id === "privacy" ? "terms" : "privacy";
  const base = opts.base.endsWith("/") ? opts.base : `${opts.base}/`;
  const href = (page: LegalDocId | "download" | "super", l: LegalLang = lang) => `${base}${pagePath(page, l)}`;
  const url = `${SITE_URL}/${pagePath(id, lang)}`;
  const title = `${v.title} | برفی · Barfi`;
  const description = DESCRIPTION[id][lang];
  const fontFaces = [
    opts.fonts?.arabic && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.arabic}) format("woff2-variations");unicode-range:U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC;}`,
    opts.fonts?.latin && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.latin}) format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}`,
  ].filter(Boolean).join("");
  const langLinks = (PAGE_LANGS as LegalLang[]).map((l) => `<a href="${href(id, l)}" lang="${l}" hreflang="${l}"${l === lang ? ' aria-current="page"' : ""}>${escapeHtml(doc[l].langName)}</a>`).join("");
  const toc = v.sections.map((s, i) => `<li><a href="#s${i + 1}">${escapeHtml(s.heading.replace(/^[0-9۰-۹]+\.\s*/, ""))}</a></li>`).join("");
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage", "@id": `${url}#page`, url, name: v.title, description, inLanguage: lang,
        dateModified: EFFECTIVE_DATE, isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@type": "Organization", name: "Laal Community · لعل کامیونیتی", url: `${SITE_URL}/` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      {
        "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: lang === "en" ? "Barfi" : lang === "ps" ? "برفي" : "برفی", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: v.title, item: url },
        ],
      },
    ],
  };

  return `<!doctype html>
<html lang="${lang}" dir="${LANG_DIR[lang]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#3b78c2">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="robots" content="index, follow, max-snippet:-1">
<link rel="canonical" href="${url}">
${hreflangLinks(id, SITE_URL)}
<meta property="og:type" content="article">
<meta property="og:site_name" content="برفی · Barfi">
<meta property="og:locale" content="${OG_LOCALE[lang]}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}/img/og-card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="article:modified_time" content="${EFFECTIVE_DATE}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${SITE_URL}/img/og-card.png">
<link rel="icon" href="${base}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="${base}favicon-32.png">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>
${fontFaces}
:root{--blue:#3b78c2;--blue-d:#2a5c99;--blue-l:#e8f2fc;--ink:#1f2937;--muted:#6b7280;--line:#e5e9f0;--bg:#f6f9fd;--card:#fff;color-scheme:light dark}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:5rem}html,body{margin:0}
body{font-family:"Vazirmatn Variable","Vazirmatn",system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:var(--ink);background:var(--bg);line-height:1.8;-webkit-font-smoothing:antialiased}
a{color:var(--blue-d);font-weight:700;overflow-wrap:anywhere}
header{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 80%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line);padding:.6rem 1rem}
header .inner,main{max-width:820px;margin:0 auto}
header .inner{display:flex;align-items:center;justify-content:space-between;gap:.8rem;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:.6rem;color:var(--ink);text-decoration:none;font-weight:900;font-size:1.1rem}
.brand img{width:36px;height:36px;border-radius:10px}
nav.langs{display:flex;gap:.25rem;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:.25rem}
nav.langs a{color:var(--muted);border-radius:999px;padding:.15rem .85rem;text-decoration:none}
nav.langs a[aria-current]{background:var(--blue);color:#fff}
main{padding:0 1rem 1rem}
.hero{margin:1.2rem 0;padding:1.5rem 1.4rem;border-radius:24px;color:#fff;background:linear-gradient(135deg,#4b8ad6,var(--blue) 55%,var(--blue-d))}
.hero h1{margin:0 0 .3rem;font-size:clamp(1.6rem,4.5vw,2.2rem);line-height:1.3;font-weight:900}
.chip{display:inline-block;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:.05rem .8rem;font-size:.88rem;font-weight:700}
.hero p{margin:.6rem 0 0;opacity:.95}
.note{background:rgba(255,255,255,.14);border-radius:12px;padding:.45rem .8rem;font-size:.9rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:1.1rem 1.3rem;margin:1rem 0;box-shadow:0 8px 24px rgba(31,41,55,.04)}
.toc h2{font-size:1.05rem;margin:0 0 .4rem;color:var(--muted)}
.toc ol{margin:0;padding-inline-start:1.4rem;columns:2 240px;column-gap:1.5rem}
.toc li{margin:.2rem 0;break-inside:avoid}.toc a{text-decoration:none}
[dir="rtl"] .toc ol{list-style:persian}
.sec h2{margin:.1rem 0 .4rem;font-size:1.15rem;font-weight:900;color:var(--blue-d)}
.sec p,.sec li{font-size:1rem}.sec ul{padding-inline-start:1.3rem;margin:.3rem 0}.sec li{margin:.35rem 0}
.more{display:flex;flex-wrap:wrap;gap:.6rem}
.more a{flex:1 1 180px;display:flex;align-items:center;justify-content:center;min-height:48px;border:2px solid var(--blue);border-radius:14px;text-decoration:none}
.more a.primary{background:var(--blue);color:#fff}
footer{color:var(--muted);font-size:.9rem;text-align:center;padding:.4rem 0 2rem}
@media (prefers-color-scheme:dark){:root{--ink:#e7ecf3;--muted:#9aa4b5;--line:#273246;--bg:#0f1520;--card:#161e2c;--blue-l:#1b2a40;--blue-d:#8ab9ec}}
</style>
</head>
<body>
<header><div class="inner">
<a class="brand" href="${base}"><img src="${base}img/icon-192.png" alt="" width="36" height="36">برفی · Barfi</a>
<nav class="langs" aria-label="${escapeHtml(chrome.languages)}">${langLinks}</nav>
</div></header>
<main>
<article lang="${lang}" dir="${v.dir}">
<section class="hero">
<h1>${escapeHtml(v.title)}</h1>
<span class="chip">${escapeHtml(UPDATED[lang])} · ${escapeHtml(v.effective)}</span>
${chrome.governing ? `<p class="note">${escapeHtml(chrome.governing)}</p>` : ""}
${v.intro.map((p) => `<p>${linkify(p)}</p>`).join("")}
</section>
<nav class="card toc" aria-label="${escapeHtml(CONTENTS[lang])}"><h2>${escapeHtml(CONTENTS[lang])}</h2><ol>${toc}</ol></nav>
${v.sections.map(section).join("\n")}
<div class="card more">
<a href="${href(other)}">${escapeHtml(chrome[other])}</a>
<a href="${href("download")}">${escapeHtml(DOWNLOAD[lang])}</a>
<a href="${href("super")}">${escapeHtml(SUPER[lang])}</a>
<a class="primary" href="${base}">${escapeHtml(chrome.backToApp)}</a>
</div>
</article>
</main>
<footer><p>${escapeHtml(chrome.contact)}: <a href="mailto:${CONTACT_EMAIL}" dir="ltr">${CONTACT_EMAIL}</a></p></footer>
</body>
</html>
`;
}
