// Renders the public /download page (./content.ts) to one static HTML file, in the look of the legal pages
// (src/legal/render.ts): Dari first, with Pashto and English one tap away. Built by ./plugin.ts; runs only in Node.
import { CONTACT_EMAIL as SUPPORT_EMAIL, SITE_URL } from "../legal/content.ts";
import { LANG_DIR, OG_LOCALE, PAGE_LANGS, hreflangLinks, pagePath } from "../lib/pageRoutes.ts";
import { APK_RELEASE, DIRECT_APK_URL, LATEST_RELEASE_API, DOWNLOAD_LANGS, DOWNLOAD_TEXT, type DownloadLang, type DownloadText } from "./content.ts";

export interface DownloadRenderOptions {
  base: string;
  fonts?: { arabic?: string; latin?: string };
  /** The page's script (./hero.ts) as built or served; without it the page is fully static. */
  script?: string;
  /** The page's language (its own address: /download, /ps/download, /en/download); Dari when left out. */
  lang?: DownloadLang;
}

/** Search titles and descriptions per language (the words people search for first). */
const SEO: Record<DownloadLang, { title: string; description(v: string): string }> = {
  fa: {
    title: "دانلود برفی (Barfi) برای اندروید | آموزش برنامه‌نویسی و زبان انگلیسی به فارسی و پښتو",
    description: (v) => `دانلود اپ برفی نسخهٔ ${v} برای اندروید از اپ‌خانه یا فایل APK مستقیم، و نصب نسخهٔ وب روی آیفون. برنامه‌نویسی، انگلیسی، آلمانی و ترکی را به فارسی و پښتو با درس‌های کوتاه یاد بگیر.`,
  },
  ps: {
    title: "برفي (Barfi) ډاونلوډ د اندروید لپاره | په پښتو کې پروګرام لیکل او انګلیسي ژبه زده کړه",
    description: (v) => `د برفي اپ ${v} نسخه د اندروید لپاره له اپ‌خانې یا مستقیم APK فایل څخه ډاونلوډ کړه، او په آیفون کې وېب نسخه نصب کړه. پروګرام لیکل، انګلیسي، الماني او ترکي په پښتو او فارسي کې د لنډو درسونو سره زده کړه.`,
  },
  en: {
    title: "Download Barfi for Android (APK) | Learn coding and English in Dari and Pashto",
    description: (v) => `Download the Barfi app ${v} for Android from AppKhana or as a direct APK, or install the web app on iPhone. Learn programming, English, German and Turkish in Dari and Pashto with short lessons.`,
  },
};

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

const ARROW = `<svg class="ic-arrow" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 4v11m0 0-5-5m5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHECK = `<svg class="ic-check" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function version(lang: DownloadLang, t: DownloadText, base: string): string {
  const v = APK_RELEASE;
  return `<article id="${lang}" lang="${lang}" dir="${t.dir}" class="v">
<section class="hero">
  <h1>${esc(t.title)}</h1>
  <p class="sub">${esc(t.sub)}</p>
  <div class="dls">
    <a class="dl store" href="${v.url}" rel="noopener">
      <img class="ak" src="${base}img/appkhana.png" alt="" width="44" height="44">
      <span class="txt"><small>${esc(t.storeLabel)}</small><b>${esc(t.storeName)}</b></span>
    </a>
    <a class="dl direct" href="${DIRECT_APK_URL}" download>
      <span class="ic">${ARROW}${CHECK}</span>
      <span class="txt"><small>${esc(t.directLabel)} · <span data-gh-version>${ver(lang)}</span></small><b class="idle">${esc(t.directButton)}</b><b class="done">${esc(t.downloading)}</b></span>
      <span class="shine" aria-hidden="true"></span>
    </a>
  </div>
  <p class="meta">${esc(t.version(ver(lang)))} · ${esc(t.updated(releaseDate(lang)))} · ${esc(t.size(localDigits(String(v.sizeMb), lang)))}</p>
  <p class="muted">${esc(t.apkBody)} ${esc(t.apkNote)}</p>
  <p class="muted small">${esc(t.directNote)}</p>
  ${v.sha256 ? `<details><summary>${esc(t.sha)} (${esc(t.version(ver(lang)))})</summary><code dir="ltr">${v.sha256}</code></details>` : ""}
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
<section class="card">
  <h2>${esc(t.featuresTitle)}</h2>
  <ul class="feats">${t.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
</section>
<section class="card">
  <h2>${esc(t.shotsTitle)}</h2>
  <div class="shots">
    <img src="${base}screens/narrow-home.webp" alt="${esc(t.shots[0])}" width="1080" height="2400" loading="lazy" decoding="async">
    <img src="${base}screens/narrow-profile.webp" alt="${esc(t.shots[1])}" width="1080" height="2400" loading="lazy" decoding="async">
    <img class="wide" src="${base}screens/wide-home.webp" alt="${esc(t.shots[2])}" width="1920" height="1200" loading="lazy" decoding="async">
  </div>
</section>
<section class="card faq">
  <h2>${esc(t.faqTitle)}</h2>
  ${t.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("\n  ")}
</section>
<footer>
  <p><a href="${base}${pagePath("super", lang)}">${esc(t.superLink)}</a> · <a href="${base}${pagePath("privacy", lang)}">${esc(t.privacy)}</a> · <a href="${base}${pagePath("terms", lang)}">${esc(t.terms)}</a></p>
  <p>${esc(t.support)}: <a href="mailto:${SUPPORT_EMAIL}" dir="ltr">${SUPPORT_EMAIL}</a></p>
</footer>
</article>`;
}

export function renderDownloadPage(opts: DownloadRenderOptions): string {
  const base = opts.base.endsWith("/") ? opts.base : `${opts.base}/`;
  const v = APK_RELEASE;
  // The words people search for first ("دانلود برفی", "دانلود اپ برفی", "Barfi APK"), then what Barfi is.
  const lang: DownloadLang = opts.lang ?? "fa";
  const t = DOWNLOAD_TEXT[lang];
  const title = SEO[lang].title;
  const description = SEO[lang].description(localDigits(v.version, lang));
  const ogImage = `${SITE_URL}/img/og-download.png`;
  const url = `${SITE_URL}/${pagePath("download", lang)}`;
  const fontFaces = [
    opts.fonts?.arabic && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.arabic}) format("woff2-variations");unicode-range:U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC;}`,
    opts.fonts?.latin && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.latin}) format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}`,
  ].filter(Boolean).join("");
  const fa = t;
  const org = { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: "Laal Community · لعل کامیونیتی", url: `${SITE_URL}/`, logo: `${SITE_URL}/img/icon-512.png`, sameAs: ["https://github.com/Laal-Community"] };
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#page`,
        url,
        name: title,
        description,
        inLanguage: lang,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        primaryImageOfPage: { "@type": "ImageObject", url: ogImage, width: 1200, height: 630 },
        about: { "@id": `${url}#app` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: fa.home, item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: fa.title, item: url },
        ],
      },
      {
        "@type": "MobileApplication",
        "@id": `${url}#app`,
        name: "برفی · Barfi",
        alternateName: ["Barfi", "برفی", "اپ برفی"],
        description: "برنامه‌نویسی، زبان انگلیسی، آلمانی و ترکی را به فارسی و پښتو با درس‌های کوتاه و بازی‌گونه یاد بگیر. Learn programming, English, German and Turkish in Dari and Pashto.",
        operatingSystem: "Android 8.0+, iOS (web app)",
        applicationCategory: "EducationalApplication",
        applicationSubCategory: "Language learning, Programming",
        softwareVersion: v.version,
        datePublished: v.date,
        fileSize: `${v.sizeMb}MB`,
        downloadUrl: [v.url, DIRECT_APK_URL],
        installUrl: `${SITE_URL}/`,
        url,
        image: `${SITE_URL}/img/icon-512.png`,
        screenshot: ["screens/narrow-home.webp", "screens/narrow-profile.webp", "screens/wide-home.webp"].map((s) => `${SITE_URL}/${s}`),
        featureList: fa.features,
        inLanguage: ["fa", "ps", "en"],
        offers: { "@type": "Offer", price: "0", priceCurrency: "AFN" },
        author: { "@id": `${SITE_URL}/#org` },
        publisher: org,
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        inLanguage: lang,
        mainEntity: fa.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
  const langLinks = DOWNLOAD_LANGS.map((l) => `<a href="${base}${pagePath("download", l)}" lang="${l}" hreflang="${l}"${l === lang ? ' aria-current="page"' : ""}>${esc(DOWNLOAD_TEXT[l].langName)}</a>`).join("");

  return `<!doctype html>
<html lang="${lang}" dir="${LANG_DIR[lang]}" data-lang="${lang}" data-base="${base}" data-release-api="${LATEST_RELEASE_API}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#3b78c2">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${url}">
${hreflangLinks("download", SITE_URL)}
<meta name="keywords" content="دانلود برفی, اپ برفی, برفی اپ, Barfi, Barfi APK, دانلود برفی اندروید, آموزش برنامه‌نویسی به فارسی, آموزش انگلیسی به فارسی, آموزش پایتون, اپ‌خانه, برفي ډاونلوډ">
<meta name="author" content="Laal Community">
<meta name="application-name" content="برفی · Barfi">
<meta name="apple-mobile-web-app-title" content="برفی">
${PAGE_LANGS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${OG_LOCALE[l]}">`).join("\n")}
<meta property="og:type" content="website">
<meta property="og:site_name" content="برفی · Barfi">
<meta property="og:locale" content="${OG_LOCALE[lang]}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="دانلود برفی از اپ‌خانه یا فایل APK: برنامه‌نویسی، انگلیسی و آلمانی به فارسی و پښتو">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${ogImage}">
<meta name="twitter:image:alt" content="دانلود برفی · Download Barfi">
<link rel="icon" href="${base}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="${base}favicon-32.png">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<link rel="manifest" href="${base}manifest.webmanifest">
<link rel="preload" as="image" href="${base}img/barfi-wave.webp">
${opts.script ? `<script type="module" src="${opts.script}"></script>` : ""}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>
${fontFaces}
:root{--blue:#3b78c2;--blue-d:#2a5c99;--blue-l:#e8f2fc;--sky:#8ec5ff;--ak:#e32324;--ak-d:#b8191a;--ink:#1f2937;--muted:#6b7280;--line:#e5e9f0;--bg:#f6f9fd;--card:#ffffff;color-scheme:light dark}
*{box-sizing:border-box}
html,body{margin:0}
body{font-family:"Vazirmatn Variable","Vazirmatn",system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:var(--ink);background:var(--bg);line-height:1.75;-webkit-font-smoothing:antialiased}
a{color:var(--blue-d);font-weight:700;overflow-wrap:anywhere}
header{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 78%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line);padding:.6rem 1rem}
header .inner,main{max-width:880px;margin:0 auto}
header .inner{display:flex;align-items:center;justify-content:space-between;gap:.8rem;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:.6rem;color:var(--ink);text-decoration:none;font-weight:900;font-size:1.15rem}
.brand img{width:38px;height:38px;border-radius:11px;box-shadow:0 2px 8px rgba(59,120,194,.25)}
nav.langs{display:flex;gap:.25rem;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:.25rem}
nav.langs a{position:relative;color:var(--muted);border-radius:999px;padding:.2rem .9rem;text-decoration:none;font-weight:700;transition:background .2s,color .2s}
nav.langs a:hover{color:var(--ink);background:var(--blue-l)}
/* Active language: solid brand pill with a dot; the rest stay quiet. Dari is active when no language is picked. */
nav.langs a[aria-current]{background:var(--blue);color:#fff;font-weight:900;box-shadow:0 3px 10px rgba(59,120,194,.35)}
nav.langs a[aria-current]::before{content:"";display:inline-block;width:.42rem;height:.42rem;border-radius:50%;background:#fff;margin-inline-end:.4rem;vertical-align:middle}
main{padding:0 1rem}
.stage-wrap{position:relative;margin:1.2rem auto 0;width:calc(100% - 2rem);max-width:880px;border-radius:28px;overflow:hidden;background:radial-gradient(120% 90% at 50% 100%,#cfe6ff 0,#eaf4ff 45%,#f7fbff 100%);border:1px solid #d8e7f8}
.stage-wrap::after{content:"";position:absolute;inset:auto 0 0;height:38%;background:linear-gradient(transparent,rgba(255,255,255,.75));pointer-events:none}
#barfi3d{position:relative;height:clamp(260px,46vw,380px);display:grid;place-items:center;cursor:pointer}
#barfi3d .still{width:clamp(170px,30vw,240px);height:auto;filter:drop-shadow(0 18px 24px rgba(42,92,153,.25))}
#barfi3d.live .still{display:none}
#barfi3d canvas{position:absolute;inset:0;width:100%!important;height:100%!important}
.say{position:absolute;top:1rem;inset-inline-start:50%;translate:-50% 0;z-index:2;background:#fff;color:var(--ink);font-weight:800;border-radius:18px;padding:.5rem 1rem;box-shadow:0 8px 22px rgba(31,41,55,.12);white-space:nowrap;font-size:.98rem;animation:pop .5s .6s both}
[dir="rtl"] .say{translate:50% 0}
.say::after{content:"";position:absolute;bottom:-8px;left:50%;translate:-50% 0;border:8px solid transparent;border-bottom:0;border-top-color:#fff}
@keyframes pop{from{opacity:0;transform:translateY(8px) scale(.9)}to{opacity:1;transform:none}}
.hero{text-align:center;padding:1.4rem 0 .4rem}
h1{margin:.2rem 0;font-size:clamp(1.9rem,5vw,2.6rem);line-height:1.25;font-weight:900;letter-spacing:-.01em;background:linear-gradient(90deg,var(--blue-d),var(--blue));-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{max-width:560px;margin:.4rem auto 1rem;color:var(--muted);font-size:1.05rem}
.dls{display:flex;gap:.8rem;justify-content:center;flex-wrap:wrap;margin:1.1rem 0 .6rem}
.dl{position:relative;overflow:hidden;display:inline-flex;align-items:center;gap:.7rem;min-width:240px;min-height:64px;padding:.55rem 1.2rem;border-radius:18px;text-decoration:none;color:#fff;text-align:start;transition:transform .18s,box-shadow .18s}
.dl:hover{transform:translateY(-2px)}
.dl:active{transform:translateY(1px)}
.dl:focus-visible{outline:3px solid var(--sky);outline-offset:3px}
.dl .txt{display:flex;flex-direction:column;line-height:1.25}
.dl small{font-size:.78rem;font-weight:600;opacity:.9}
.dl b{font-size:1.15rem;font-weight:900}
.dl.store{background:linear-gradient(180deg,#ef3536,var(--ak));box-shadow:0 6px 0 var(--ak-d),0 12px 24px rgba(227,35,36,.3)}
.dl.store:hover{box-shadow:0 8px 0 var(--ak-d),0 16px 28px rgba(227,35,36,.35)}
.dl.store .ak{width:44px;height:44px;border-radius:12px;background:#fff;object-fit:contain;padding:2px}
.dl.direct{background:linear-gradient(135deg,#4b8ad6,var(--blue) 55%,var(--blue-d));box-shadow:0 6px 0 #234c80,0 12px 24px rgba(59,120,194,.35)}
.dl.direct:hover{box-shadow:0 8px 0 #234c80,0 16px 30px rgba(59,120,194,.45)}
.dl.direct .ic{position:relative;display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:rgba(255,255,255,.18)}
.dl.direct .ic svg{position:absolute}
.ic-arrow{animation:drop 1.6s ease-in-out 3}
.dl.direct:hover .ic-arrow{animation:drop .9s ease-in-out infinite}
.ic-check,.dl.direct .done{display:none}
.dl.direct.started .ic-arrow,.dl.direct.started .idle{display:none}
.dl.direct.started .ic-check{display:block;animation:pop .35s both}
.dl.direct.started .done{display:block}
.dl.direct.started{background:linear-gradient(135deg,#34a865,#23894f)}
@keyframes drop{0%,100%{transform:translateY(-3px)}50%{transform:translateY(4px)}}
/* A light sweeps across the direct button a few times, and again on hover. */
.shine{position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.45) 48%,transparent 66%);transform:translateX(-120%);animation:sweep 2.8s 1.2s ease-in-out 3;pointer-events:none}
.dl.direct:hover .shine{animation:sweep 1.1s ease-in-out}
@keyframes sweep{to{transform:translateX(120%)}}
.dl.direct::before{content:"";position:absolute;inset:-3px;border-radius:21px;border:2px solid var(--sky);opacity:0;animation:ring 2.4s 1s ease-out 3;pointer-events:none}
@keyframes ring{0%{opacity:.8;transform:scale(1)}100%{opacity:0;transform:scale(1.12)}}
.meta{color:var(--ink);font-weight:700;font-size:.92rem;margin-top:1rem}
.muted{color:var(--muted);font-size:.92rem;max-width:620px;margin:.3rem auto}
.small{font-size:.82rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:1.3rem 1.4rem;margin:1.4rem 0;box-shadow:0 10px 30px rgba(31,41,55,.05)}
h2{margin:.1rem 0 .4rem;font-size:1.3rem;font-weight:900;color:var(--blue-d)}
h3{margin:.4rem 0;font-size:1.05rem;display:flex;align-items:center;gap:.4rem}
p{margin:.4rem 0}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 1.2rem;border-radius:14px;border:2px solid var(--blue);color:var(--blue-d);text-decoration:none;font-weight:800;margin:.6rem 0;transition:background .2s}
.btn:hover{background:var(--blue-l)}
.btn.wide{display:flex;width:100%}
details{margin:.6rem auto 0;font-size:.82rem;color:var(--muted);max-width:620px}
summary{cursor:pointer}
code{display:block;word-break:break-all;background:var(--blue-l);border-radius:10px;padding:.4rem .6rem;margin-top:.3rem;font-size:.76rem;text-align:left}
.cols{display:grid;gap:.8rem;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin:.6rem 0}
.os{background:var(--bg);border:1px solid var(--line);border-radius:16px;padding:.7rem 1rem}
.steps{margin:.2rem 0;padding-inline-start:1.3rem}
.steps li{margin:.35rem 0}
[dir="rtl"] .steps{list-style:persian}
.note{background:var(--blue-l);border-radius:12px;padding:.5rem .8rem;font-size:.9rem}
.feats{margin:.3rem 0;padding-inline-start:1.3rem}
.feats li{margin:.35rem 0}
.shots{display:grid;grid-template-columns:1fr 1fr;gap:.8rem;margin-top:.6rem}
.shots img{width:100%;height:auto;border-radius:18px;border:1px solid var(--line);background:var(--bg)}
.shots img.wide{grid-column:1/-1}
.faq details{max-width:none;margin:.5rem 0;font-size:1rem;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:.6rem .9rem}
.faq summary{font-weight:800}
.faq details p{color:var(--muted);margin:.4rem 0 .1rem}
footer{color:var(--muted);font-size:.9rem;text-align:center;padding:.6rem 0 2rem}
@media (max-width:540px){.dl{width:100%}.say{font-size:.88rem}}
@media (prefers-reduced-motion:reduce){*,*::before{animation:none!important;transition:none!important}}
@media (prefers-color-scheme:dark){:root{--ink:#e7ecf3;--muted:#9aa4b5;--line:#273246;--bg:#0f1520;--card:#161e2c;--blue-l:#1b2a40;--blue-d:#8ab9ec}
.stage-wrap{background:radial-gradient(120% 90% at 50% 100%,#1d3552 0,#142338 50%,#0f1826 100%);border-color:#22324a}.stage-wrap::after{background:linear-gradient(transparent,rgba(15,21,32,.7))}
.say{background:#1f2a3c;color:var(--ink)}.say::after{border-top-color:#1f2a3c}h1{background:linear-gradient(90deg,#8ab9ec,#b9d8fb);-webkit-background-clip:text;background-clip:text}}
</style>
</head>
<body>
<header><div class="inner">
<a class="brand" href="${base}"><img src="${base}img/icon-192.png" alt="" width="40" height="40">برفی · Barfi</a>
<nav class="langs" aria-label="Language">${langLinks}</nav>
</div></header>
<div class="stage-wrap">
<p class="say" aria-hidden="true">${esc(t.say)}</p>
<div id="barfi3d"><img class="still" src="${base}img/barfi-wave.webp" alt="برفی · Barfi" width="240" height="240"></div>
</div>
<main>
${version(lang, t, base)}
</main>
</body>
</html>
`;
}
