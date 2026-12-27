// Renders the public /download page (./content.ts) to one static HTML file, in the look of the legal pages
// (src/legal/render.ts): Dari first, with Pashto and English one tap away. Built by ./plugin.ts; runs only in Node.
import { CONTACT_EMAIL as SUPPORT_EMAIL, SITE_URL } from "../legal/content.ts";
import { APK_RELEASE, DOWNLOAD_LANGS, DOWNLOAD_TEXT, type DownloadLang, type DownloadText } from "./content.ts";

export interface DownloadRenderOptions {
  base: string;
  fonts?: { arabic?: string; latin?: string };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const LOCALE: Record<DownloadLang, string> = { fa: "fa-AF", ps: "ps-AF", en: "en-GB" };

/** The release date in each language: Afghan solar calendar for Dari and Pashto, Gregorian for English. */
export function releaseDate(lang: DownloadLang, iso: string = APK_RELEASE.date): string {
  const d = new Date(`${iso}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kabul" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")} ${get("month")} ${get("year")}`;
}
/** Digits in the language's own numerals (Dari and Pashto use Eastern Arabic-Indic digits). */
export const localDigits = (s: string, lang: DownloadLang) => (lang === "en" ? s : s.replace(/\d/g, (c) => "۰۱۲۳۴۵۶۷۸۹"[+c]));
/** A version number kept left to right inside Dari or Pashto text (0.20.0, never 0.20.0 reversed). */
const ver = (lang: DownloadLang) => `\u2066${localDigits(APK_RELEASE.version, lang)}\u2069`;

function steps(list: string[]): string {
  return `<ol class="steps">${list.map((s) => `<li>${esc(s).replace("barfiaf.vercel.app", `<a href="${SITE_URL}/" dir="ltr">barfiaf.vercel.app</a>`)}</li>`).join("")}</ol>`;
}

function version(lang: DownloadLang, t: DownloadText, base: string): string {
  const v = APK_RELEASE;
  return `<article id="${lang}" lang="${lang}" dir="${t.dir}" class="v">
<section class="hero card">
  <img class="mascot" src="${base}img/barfi-wave.webp" alt="" width="180" height="180">
  <h1>${esc(t.title)}</h1>
  <p>${esc(t.sub)}</p>
</section>
<section class="card apk">
  <h2>${esc(t.apkTitle)}</h2>
  <p>${esc(t.apkBody)}</p>
  <p class="ver"><span class="badge" data-version="${v.version}">${esc(t.version(ver(lang)))}</span></p>
  <p class="meta">${esc(t.updated(releaseDate(lang)))} · ${esc(t.size(localDigits(String(v.sizeMb), lang)))}</p>
  <a class="btn wide" href="${v.url}" rel="noopener">${esc(t.apkButton)} · ${esc(t.version(ver(lang)))}</a>
  <p class="muted">${esc(t.apkNote)}</p>
  <details><summary>${esc(t.sha)}</summary><code dir="ltr">${v.sha256}</code></details>
</section>
<section class="card">
  <h2>${esc(t.pwaTitle)}</h2>
  <p>${esc(t.pwaBody)}</p>
  <div class="cols">
    <div class="os"><h3><span class="os-ic" aria-hidden="true">🤖</span>${esc(t.androidTitle)}</h3>${steps(t.android)}</div>
    <div class="os"><h3><span class="os-ic" aria-hidden="true">📱</span>${esc(t.iosTitle)}</h3>${steps(t.ios)}<p class="note">${esc(t.iosNote)}</p></div>
  </div>
  <a class="btn ghost wide" href="${base}">${esc(t.openApp)}</a>
</section>
<footer>
  <p><a href="${base}privacy#${lang}">${esc(t.privacy)}</a> · <a href="${base}terms#${lang}">${esc(t.terms)}</a></p>
  <p>${esc(t.support)}: <a href="mailto:${SUPPORT_EMAIL}" dir="ltr">${SUPPORT_EMAIL}</a></p>
</footer>
</article>`;
}

export function renderDownloadPage(opts: DownloadRenderOptions): string {
  const base = opts.base.endsWith("/") ? opts.base : `${opts.base}/`;
  const v = APK_RELEASE;
  const title = `دانلود برفی · Download Barfi ${v.version}`;
  const description = `برفی را دانلود کن: اپ اندروید نسخهٔ ${localDigits(v.version, "fa")} از اپ‌خانه، و آموزش نصب نسخهٔ وب (PWA) روی اندروید و آیفون. Download Barfi ${v.version} for Android, or install the web app on Android and iPhone.`;
  const url = `${SITE_URL}/download`;
  const fontFaces = [
    opts.fonts?.arabic && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.arabic}) format("woff2-variations");unicode-range:U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC;}`,
    opts.fonts?.latin && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.latin}) format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}`,
  ].filter(Boolean).join("");
  const ld = {
    "@context": "https://schema.org",
    "@type": "MobileApplication",
    name: "Barfi | برفی",
    operatingSystem: "Android, iOS (web app)",
    applicationCategory: "EducationalApplication",
    softwareVersion: v.version,
    datePublished: v.date,
    fileSize: `${v.sizeMb}MB`,
    downloadUrl: v.url,
    installUrl: `${SITE_URL}/`,
    url,
    image: `${SITE_URL}/img/icon-512.png`,
    inLanguage: ["fa", "ps", "en"],
    offers: { "@type": "Offer", price: "0", priceCurrency: "AFN" },
  };
  const langLinks = DOWNLOAD_LANGS.map((l) => `<a href="#${l}" lang="${l}">${esc(DOWNLOAD_TEXT[l].langName)}</a>`).join("");

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#3b78c2">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="fa" href="${url}#fa">
<link rel="alternate" hreflang="ps" href="${url}#ps">
<link rel="alternate" hreflang="en" href="${url}#en">
<link rel="alternate" hreflang="x-default" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="برفی · Barfi">
<meta property="og:locale" content="fa_AF">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}/img/og-card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="برفی، پلنگ برفی">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE_URL}/img/og-card.png">
<link rel="icon" href="${base}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="${base}favicon-32.png">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<link rel="manifest" href="${base}manifest.webmanifest">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>
${fontFaces}
:root{--green:#3b78c2;--green-d:#2a5c99;--blue-l:#e8f2fc;--blue-d:#2f6fb4;--ink:#3b4252;--muted:#7b8496;--line:#e3e7ee;--bg:#fff;--card:#fff;color-scheme:light dark}
*{box-sizing:border-box}
html,body{margin:0}
body{font-family:"Vazirmatn Variable","Vazirmatn",system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:var(--ink);background:var(--bg);background-image:radial-gradient(circle at 10% 0%,#f1f5fb 0,transparent 40%),radial-gradient(circle at 90% 100%,#eef3f9 0,transparent 40%);background-attachment:fixed;line-height:1.75}
a{color:var(--blue-d);font-weight:700;overflow-wrap:anywhere}
header{background:var(--green);color:#fff;padding:.9rem 1rem}
header .inner,main{max-width:760px;margin:0 auto}
header .inner{display:flex;align-items:center;justify-content:space-between;gap:.8rem;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:.6rem;color:#fff;text-decoration:none;font-weight:900;font-size:1.2rem}
.brand img{width:40px;height:40px;border-radius:12px;background:#fff}
nav.langs{display:flex;gap:.4rem}
nav.langs a{color:#fff;background:rgba(255,255,255,.16);border:2px solid rgba(255,255,255,.3);border-radius:999px;padding:.1rem .8rem;text-decoration:none}
main{padding:1rem}
.v{display:none}
.v:target,main:not(:has(.v:target)) #fa{display:block}
.card{background:var(--card);border:2px solid var(--line);border-bottom-width:5px;border-radius:16px;padding:1.2rem 1.3rem;margin:1rem 0}
.hero{text-align:center}
.mascot{width:150px;height:150px;object-fit:contain}
h1{margin:.3rem 0;font-size:1.8rem;line-height:1.3;color:var(--green-d)}
h2{margin:.1rem 0 .4rem;font-size:1.3rem;color:var(--green-d)}
h3{margin:.4rem 0;font-size:1.05rem;display:flex;align-items:center;gap:.4rem}
p{margin:.4rem 0}
.apk{border-color:var(--green)}
.ver{margin:.6rem 0 .2rem}
.badge{display:inline-block;background:var(--blue-l);color:var(--green-d);border-radius:999px;padding:.2rem 1rem;font-weight:900;font-size:1.25rem}
.meta,.muted{color:var(--muted);font-size:.92rem}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 1.2rem;border-radius:16px;border:2px solid var(--green-d);border-bottom-width:5px;background:var(--green);color:#fff;text-decoration:none;font-weight:800;margin:.6rem 0}
.btn.wide{display:flex;width:100%}
.btn.ghost{background:transparent;color:var(--green-d)}
details{margin-top:.4rem;font-size:.85rem;color:var(--muted)}
summary{cursor:pointer}
code{display:block;word-break:break-all;background:var(--blue-l);border-radius:10px;padding:.4rem .6rem;margin-top:.3rem;font-size:.78rem}
.cols{display:grid;gap:.8rem;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin:.6rem 0}
.os{border:2px solid var(--line);border-radius:14px;padding:.6rem .9rem}
.steps{margin:.2rem 0;padding-inline-start:1.3rem}
.steps li{margin:.35rem 0}
[dir="rtl"] .steps{list-style:persian}
.note{background:var(--blue-l);border-radius:12px;padding:.5rem .8rem;font-size:.9rem}
footer{color:var(--muted);font-size:.92rem;text-align:center;padding:.6rem 0 2rem}
@media (prefers-color-scheme:dark){:root{--ink:#e3e8f0;--muted:#9aa4b5;--line:#2c3546;--bg:#151b26;--card:#1b2230;--blue-l:#1f2b3d;--blue-d:#8ab9ec;--green-d:#8ab9ec}body{background-image:none}.btn{color:#fff;border-color:#2a5c99}.btn.ghost{color:var(--green-d);border-color:var(--green-d)}}
</style>
</head>
<body>
<header><div class="inner">
<a class="brand" href="${base}"><img src="${base}img/icon-192.png" alt="" width="40" height="40">برفی · Barfi</a>
<nav class="langs" aria-label="Language">${langLinks}</nav>
</div></header>
<main>
${DOWNLOAD_LANGS.map((l) => version(l, DOWNLOAD_TEXT[l], base)).join("\n")}
</main>
</body>
</html>
`;
}
