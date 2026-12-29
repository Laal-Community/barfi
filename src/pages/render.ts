// Renders the public info pages (./content.ts) to static HTML, one file per page and language, in the look of the
// /download and /super pages: a language toggle (links to each language's own address), search metadata (title,
// description, canonical, hreflang, Open Graph, structured data) and the web app manifest. Runs only in Node.
import { ABOUT, APPKHANA_URL, INFO_LANGS, LANG_META, LAAL_GITHUB, SITE_URL, SOON, SUPPORT_EMAIL, infoPath, type InfoLang, type InfoPageId } from "./content.ts";

export interface InfoRenderOptions { base: string; fonts?: { arabic?: string; latin?: string } }

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const CHECK = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const OG_IMAGE: Record<InfoPageId, string> = { about: "img/og-about.png", blog: "img/og-card.png", ads: "img/og-card.png" };
const LEGAL_HASH: Record<InfoLang, string> = { fa: "fa", ps: "ps", en: "en" };

function meta(page: InfoPageId, lang: InfoLang): { title: string; description: string; keywords?: string; h1: string } {
  if (page === "about") { const a = ABOUT[lang]; return { title: a.title, description: a.description, keywords: a.keywords, h1: a.h1 }; }
  const s = SOON[page][lang];
  return { title: s.title, description: s.description, h1: s.h1 };
}

function body(page: InfoPageId, lang: InfoLang, base: string): string {
  const m = LANG_META[lang];
  if (page === "about") {
    const a = ABOUT[lang];
    return `<section class="hero">
  <img class="mascot" src="${base}img/barfi-wave.webp" alt="${esc(m.brand)}" width="200" height="200">
  <h1>${esc(a.h1)}</h1>
  <p class="sub">${esc(a.lead)}</p>
  <a class="cta" href="${base}">${esc(a.cta)}</a>
</section>
<section class="card"><h2>${esc(a.whatTitle)}</h2><ul>${a.what.map((w) => `<li>${CHECK}${esc(w)}</li>`).join("")}</ul></section>
<section class="card"><h2>${esc(a.whyTitle)}</h2><p>${esc(a.why)}</p></section>
<section class="card"><h2>${esc(a.howTitle)}</h2><ul>${a.how.map((w) => `<li>${CHECK}${esc(w)}</li>`).join("")}</ul></section>
<section class="card who"><h2>${esc(a.whoTitle)}</h2><p>${esc(a.who)}</p>
  <p><a href="${LAAL_GITHUB}" rel="noopener" target="_blank">${esc(a.github)}</a> · <a href="mailto:${SUPPORT_EMAIL}" dir="ltr">${SUPPORT_EMAIL}</a></p></section>
<div class="row"><a class="cta" href="${base}">${esc(a.cta)}</a><a class="btn ghost" href="${APPKHANA_URL}" rel="noopener" target="_blank">${esc(a.download)}</a></div>`;
  }
  const s = SOON[page][lang];
  return `<section class="hero soon-hero">
  <img class="mascot" src="${base}img/barfi-think.webp" alt="${esc(m.brand)}" width="200" height="200">
  <span class="ribbon">${esc(m.soon)}</span>
  <h1>${esc(s.h1)}</h1>
  <p class="sub">${esc(s.body)}</p>
  ${page === "ads" ? `<p class="sub">${esc(s.note)} <a class="mail" href="mailto:${SUPPORT_EMAIL}" dir="ltr">${SUPPORT_EMAIL}</a></p>` : `<p class="sub">${esc(s.note)}</p>`}
  <a class="cta" href="${base}">${esc(ABOUT[lang].cta)}</a>
</section>`;
}

export function renderInfoPage(page: InfoPageId, lang: InfoLang, opts: InfoRenderOptions): string {
  const base = opts.base.endsWith("/") ? opts.base : `${opts.base}/`;
  const m = LANG_META[lang];
  const { title, description, keywords, h1 } = meta(page, lang);
  const url = `${SITE_URL}/${infoPath(page, lang)}`;
  const ogImage = `${SITE_URL}/${OG_IMAGE[page]}`;
  const fontFaces = [
    opts.fonts?.arabic && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.arabic}) format("woff2-variations");unicode-range:U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200E,U+FB50-FDFF,U+FE70-FEFF}`,
    opts.fonts?.latin && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.latin}) format("woff2-variations");unicode-range:U+0000-00FF,U+2000-206F,U+20AC,U+2122}`,
  ].filter(Boolean).join("");
  const alternates = INFO_LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE_URL}/${infoPath(page, l)}">`).join("\n")
    + `\n<link rel="alternate" hreflang="x-default" href="${SITE_URL}/${infoPath(page, "fa")}">`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": page === "about" ? "AboutPage" : "WebPage", "@id": `${url}#page`, url, name: title, description, inLanguage: lang,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        primaryImageOfPage: { "@type": "ImageObject", url: ogImage, width: 1200, height: 630 },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        ...(page === "about" ? { about: { "@id": `${SITE_URL}/#app` }, publisher: { "@id": `${SITE_URL}/#org` } } : {}),
      },
      {
        "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: m.home, item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: h1, item: url },
        ],
      },
      ...(page === "about" ? [{
        "@type": "Organization", "@id": `${SITE_URL}/#org`, name: "Laal Community · لعل کامیونیتی", url: `${SITE_URL}/`,
        logo: `${SITE_URL}/img/icon-512.png`, email: SUPPORT_EMAIL, sameAs: [LAAL_GITHUB],
      }] : []),
    ],
  };
  const toggle = INFO_LANGS.map((l) => `<a href="${base}${infoPath(page, l)}" lang="${l}" hreflang="${l}"${l === lang ? ' aria-current="page" class="on"' : ""}>${esc(LANG_META[l].name)}</a>`).join("");
  const navPages = (["about", "blog", "ads"] as const).map((p) => `<a href="${base}${infoPath(p, lang)}"${p === page ? ' aria-current="page"' : ""}>${esc(m.pages[p])}</a>`)
    .concat([`<a href="${base}terms#${LEGAL_HASH[lang]}">${esc(m.pages.terms)}</a>`, `<a href="${base}privacy#${LEGAL_HASH[lang]}">${esc(m.pages.privacy)}</a>`]).join("");

  return `<!doctype html>
<html lang="${lang}" dir="${m.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#3b78c2">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
${keywords ? `<meta name="keywords" content="${esc(keywords)}">\n` : ""}<meta name="author" content="Laal Community · لعل کامیونیتی">
<meta name="application-name" content="Barfi | برفی">
<meta name="apple-mobile-web-app-title" content="Barfi | برفی">
<link rel="canonical" href="${url}">
${alternates}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Barfi | برفی">
<meta property="og:locale" content="${m.locale}">
${INFO_LANGS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${LANG_META[l].locale}">`).join("\n")}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:secure_url" content="${ogImage}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(`${h1} · Barfi | برفی`)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${ogImage}">
<meta name="twitter:image:alt" content="${esc(`${h1} · Barfi | برفی`)}">
<link rel="icon" href="${base}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="${base}favicon-32.png">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<link rel="manifest" href="${base}manifest.webmanifest">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>
${fontFaces}
:root{--blue:#3b78c2;--blue-d:#2a5c99;--blue-l:#e8f2fc;--gold:#f5b301;--ink:#1f2937;--muted:#6b7280;--line:#e5e9f0;--bg:#f6f9fd;--card:#fff;color-scheme:light dark}
*{box-sizing:border-box}html,body{margin:0}
body{font-family:"Vazirmatn Variable","Vazirmatn",system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:var(--ink);background:var(--bg);line-height:1.8;-webkit-font-smoothing:antialiased}
a{color:var(--blue-d);font-weight:700;overflow-wrap:anywhere}
header{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 80%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line);padding:.6rem 1rem}
header .inner,main,footer .inner{max-width:880px;margin:0 auto}
header .inner{display:flex;align-items:center;justify-content:space-between;gap:.8rem;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:.6rem;color:var(--ink);text-decoration:none;font-weight:900;font-size:1.15rem}
.brand img{width:38px;height:38px;border-radius:11px}
nav.langs{display:flex;gap:.25rem;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:.25rem}
nav.langs a{color:var(--muted);border-radius:999px;padding:.2rem .9rem;text-decoration:none}
nav.langs a.on{background:var(--blue);color:#fff}
main{padding:0 1rem 1rem}
.hero{text-align:center;margin:1.2rem 0;padding:1.6rem 1.2rem 1.8rem;border-radius:28px;color:#fff;background:radial-gradient(120% 90% at 50% 0,#5d9be3 0,#2a5c99 55%,#1b3f6e 100%)}
.hero .mascot{display:block;margin:0 auto;width:clamp(140px,28vw,200px);height:auto;filter:drop-shadow(0 16px 22px rgba(0,0,0,.25))}
.ribbon{display:inline-block;background:var(--gold);color:#3a2a00;font-weight:900;border-radius:999px;padding:.15rem .9rem;font-size:.9rem}
h1{margin:.4rem 0 .2rem;font-size:clamp(2rem,6vw,2.8rem);line-height:1.25;font-weight:900}
.sub{max-width:600px;margin:.4rem auto 1rem;opacity:.94}
.hero a.mail{color:#fff}
.cta{display:inline-flex;justify-content:center;align-items:center;min-height:54px;padding:0 1.6rem;border-radius:18px;background:linear-gradient(180deg,#ffc72c,var(--gold));color:#3a2a00;text-decoration:none;font-weight:900;font-size:1.05rem;box-shadow:0 5px 0 #c98d00}
.card{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:1.2rem 1.4rem;margin:1.2rem 0;box-shadow:0 10px 30px rgba(31,41,55,.05)}
h2{margin:.1rem 0 .5rem;font-size:1.25rem;font-weight:900;color:var(--blue-d)}
ul{list-style:none;margin:0;padding:0}li{display:flex;gap:.5rem;align-items:flex-start;margin:.4rem 0}li svg{flex:none;margin-top:.4rem;color:#23894f}
.row{display:flex;flex-wrap:wrap;gap:.8rem;justify-content:center;margin:1.4rem 0}
.btn{display:inline-flex;justify-content:center;align-items:center;min-height:54px;padding:0 1.4rem;border-radius:18px;text-decoration:none;font-weight:800}
.btn.ghost{border:2px solid var(--blue);color:var(--blue-d)}
footer{border-top:1px solid var(--line);color:var(--muted);font-size:.9rem;text-align:center;padding:1rem 1rem 2rem}
footer nav{display:flex;flex-wrap:wrap;justify-content:center;gap:.2rem 1rem;margin-bottom:.5rem}
footer nav a{color:var(--muted);text-decoration:none}footer nav a:hover,footer nav a[aria-current]{color:var(--blue-d)}
.made{font-size:.8rem}.made a{color:var(--muted)}
@media (prefers-color-scheme:dark){:root{--ink:#e7ecf3;--muted:#9aa4b5;--line:#273246;--bg:#0f1520;--card:#161e2c;--blue-l:#1b2a40;--blue-d:#8ab9ec}}
</style>
</head>
<body>
<header><div class="inner">
<a class="brand" href="${base}"><img src="${base}img/icon-192.png" alt="" width="40" height="40">${esc(m.brand)}</a>
<nav class="langs" aria-label="Language">${toggle}</nav>
</div></header>
<main>
${body(page, lang, base)}
</main>
<footer><div class="inner">
<nav aria-label="${esc(m.brand)}">${navPages}</nav>
<p class="made">${esc(m.madeBy)} <a href="${LAAL_GITHUB}" rel="noopener" target="_blank">${esc(m.laal)}</a></p>
</div></footer>
</body>
</html>
`;
}
