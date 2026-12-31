// Renders the public /super page (./content.ts) to one static HTML file in the look of the /download page: Dari
// first, Pashto and English one tap away, with search metadata (title, description, Open Graph, structured data for
// the product, its price and the common questions). Built by ./plugin.ts; runs only in Node.
import { SITE_URL } from "../legal/content.ts";
import { LANG_DIR, OG_LOCALE, PAGE_LANGS, hreflangLinks, pagePath } from "../lib/pageRoutes.ts";
import { CONTACT, PLUS_PRICE_AFN, SUPER_APP_PATH, SUPER_DAYS, SUPER_LANGS, SUPER_PAGE, SUPER_PAGE_TEXT, SUPER_PRICE_AFN, type SuperLang, type SuperPageText } from "./content.ts";

export interface SuperRenderOptions { base: string; fonts?: { arabic?: string; latin?: string }; lang?: SuperLang }

const SEO: Record<SuperLang, { title(p: string): string; description(p: string): string; alt(p: string): string }> = {
  fa: {
    title: (p) => `سوپر برفی (Barfi Super) | ${p} افغانی برای ۳۰ روز: انرژی بی‌پایان و پیام بی‌نهایت به برفی`,
    description: (p) => `سوپر برفی ${p} افغانی برای ۳۰ روز است: انرژی بی‌پایان برای درس‌ها، پیام بی‌نهایت و وقت بیشتر برای تماس با استاد هوش مصنوعی برفی. خرید با کریدت موبایل؛ بدون تمدید خودکار.`,
    alt: (p) => `سوپر برفی: ${p} افغانی برای ۳۰ روز`,
  },
  ps: {
    title: (p) => `سوپر برفي (Barfi Super) | ${p} افغانۍ د ۳۰ ورځو لپاره: نه ختمېدونکې انرژي او بې‌حده پیغامونه`,
    description: (p) => `سوپر برفي د ۳۰ ورځو لپاره ${p} افغانۍ دی: د درسونو لپاره نه ختمېدونکې انرژي، بې‌حده پیغامونه او له برفي استاد سره د زنګ لپاره ډېر وخت. د موبایل کرېډټ په واسطه پېرل؛ پخپله نه نوی کېږي.`,
    alt: (p) => `سوپر برفي: ${p} افغانۍ د ۳۰ ورځو لپاره`,
  },
  en: {
    title: (p) => `Barfi Super | ${p} AFN for 30 days: unlimited energy and unlimited messages with Barfi`,
    description: (p) => `Barfi Super is ${p} AFN for 30 days: unlimited energy for lessons, unlimited messages and more call time with Barfi, your AI tutor. Pay with mobile credit; no automatic renewal.`,
    alt: (p) => `Barfi Super: ${p} AFN for 30 days`,
  },
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const digits = (s: string, lang: SuperLang) => (lang === "en" ? s : s.replace(/\d/g, (c) => "۰۱۲۳۴۵۶۷۸۹"[+c]));
const CHECK = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function version(lang: SuperLang, t: SuperPageText, base: string): string {
  const link = (page: "download" | "privacy" | "terms") => `${base}${pagePath(page, lang)}`;
  const price = digits(String(SUPER_PRICE_AFN), lang);
  const perDay = digits(String(Math.ceil(SUPER_PRICE_AFN / SUPER_DAYS)), lang);
  const app = `${base}${SUPER_APP_PATH}`;
  return `<article id="${lang}" lang="${lang}" dir="${t.dir}" class="v">
<section class="hero">
  <img class="mascot" src="${base}img/barfi-celebrate.webp" alt="${esc(t.title)}" width="210" height="210">
  <span class="ribbon">${esc(t.ribbon)}</span>
  <h1>${esc(t.title)}</h1>
  <p class="sub">${esc(t.sub)}</p>
  <div class="price" aria-label="${esc(`${price} ${t.currency} ${t.period}`)}"><b>${price}</b><span><span>${esc(t.currency)}</span><small>${esc(t.period)}</small></span></div>
  <p class="perday">${esc(t.perDay(perDay))}</p>
  <a class="cta" href="${app}">${esc(t.cta)}</a>
  <p class="muted small">${esc(t.ctaNote)}</p>
</section>
<section class="plans">
  <div class="card plan super"><h2>${esc(t.benefitsTitle)}</h2><ul>${t.benefits.map((b) => `<li>${CHECK}${esc(b)}</li>`).join("")}</ul></div>
  <div class="card plan plus"><h2>${esc(t.plusTitle)}</h2><p class="plus-price">${esc(t.plusPrice(digits(String(PLUS_PRICE_AFN), lang)))}</p><ul>${t.plusBenefits.map((b) => `<li>${CHECK}${esc(b)}</li>`).join("")}</ul><p class="plus-ads">${esc(t.plusAds)}</p></div>
  <div class="card plan free"><h2>${esc(t.freeTitle)}</h2><ul>${t.free.map((b) => `<li>${esc(b)}</li>`).join("")}</ul></div>
</section>
<section class="card mission"><h2>💙 ${esc(t.missionTitle)}</h2><p>${esc(t.missionBody)}</p><ul>${t.mission.map((m) => `<li>${CHECK}${esc(m)}</li>`).join("")}</ul></section>
<section class="card how">
  <h2>${esc(t.howTitle)}</h2>
  <ol class="steps">${t.howSteps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
  <p class="warn">${esc(t.warning)}</p>
  <p class="phone" dir="ltr"><a href="tel:${CONTACT.phone}">${CONTACT.phoneDisplay}</a></p>
  <a class="btn wa" href="${CONTACT.whatsapp}" rel="noopener" target="_blank">${esc(t.whatsapp)}</a>
  <p class="soon">${esc(t.hesabpay)} · <span>${esc(t.comingSoon)}</span></p>
  <h3>${esc(t.iranTitle)}</h3>
  <p class="phone" dir="ltr"><a href="tel:${CONTACT.iranPhone}">${CONTACT.iranPhoneDisplay}</a></p>
  <a class="btn wa ghost" href="${CONTACT.iranWhatsapp}" rel="noopener" target="_blank">${esc(t.iranWhatsapp)}</a>
</section>
<section class="card faq"><h2>${esc(t.faqTitle)}</h2>
  ${t.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("\n  ")}
</section>
<a class="cta wide" href="${app}">${esc(t.cta)}</a>
<footer>
  <p><a href="${link("download")}">${esc(t.download)}</a> · <a href="${link("privacy")}">${esc(t.privacy)}</a> · <a href="${link("terms")}">${esc(t.terms)}</a></p>
  <p>${esc(t.support)}: <a href="mailto:${CONTACT.email}" dir="ltr">${CONTACT.email}</a></p>
</footer>
</article>`;
}

export function renderSuperPage(opts: SuperRenderOptions): string {
  const base = opts.base.endsWith("/") ? opts.base : `${opts.base}/`;
  const lang: SuperLang = opts.lang ?? "fa";
  const fa = SUPER_PAGE_TEXT[lang];
  const priceFa = digits(String(SUPER_PRICE_AFN), lang);
  const title = SEO[lang].title(priceFa);
  const description = SEO[lang].description(priceFa);
  const url = `${SITE_URL}/${pagePath(SUPER_PAGE, lang)}`;
  const ogImage = `${SITE_URL}/img/og-super.png`;
  const fontFaces = [
    opts.fonts?.arabic && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.arabic}) format("woff2-variations");unicode-range:U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC;}`,
    opts.fonts?.latin && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.latin}) format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}`,
  ].filter(Boolean).join("");
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage", "@id": `${url}#page`, url, name: title, description, inLanguage: lang,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        primaryImageOfPage: { "@type": "ImageObject", url: ogImage, width: 1200, height: 630 },
        about: { "@id": `${url}#product` }, breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      {
        "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: fa.home, item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: fa.title, item: url },
        ],
      },
      {
        "@type": "Product", "@id": `${url}#product`,
        name: "سوپر برفی · Barfi Super", alternateName: ["Barfi Super", "Super Barfi", "سوپر برفی"],
        description: `${fa.sub} ${SUPER_PRICE_AFN} AFN / ${SUPER_DAYS} days.`,
        image: [ogImage, `${SITE_URL}/img/barfi-celebrate.webp`],
        brand: { "@type": "Brand", name: "Barfi" },
        category: "Education subscription",
        offers: {
          "@type": "Offer", url, price: String(SUPER_PRICE_AFN), priceCurrency: "AFN", availability: "https://schema.org/InStock",
          eligibleDuration: { "@type": "QuantitativeValue", value: SUPER_DAYS, unitCode: "DAY" },
          seller: { "@type": "Organization", name: "Laal Community · لعل کامیونیتی", url: `${SITE_URL}/` },
        },
      },
      {
        "@type": "FAQPage", "@id": `${url}#faq`, inLanguage: lang,
        mainEntity: fa.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
  const langLinks = SUPER_LANGS.map((l) => `<a href="${base}${pagePath(SUPER_PAGE, l)}" lang="${l}" hreflang="${l}"${l === lang ? ' aria-current="page"' : ""}>${esc(SUPER_PAGE_TEXT[l].langName)}</a>`).join("");

  return `<!doctype html>
<html lang="${lang}" dir="${LANG_DIR[lang]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#3b78c2">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="keywords" content="سوپر برفی, Barfi Super, اشتراک برفی, قیمت سوپر برفی, برفی ۹۹ افغانی, استاد هوش مصنوعی برفی, آموزش انگلیسی به فارسی, سوپر برفي">
<meta name="author" content="Laal Community">
<meta name="application-name" content="برفی · Barfi">
<link rel="canonical" href="${url}">
${hreflangLinks(SUPER_PAGE, SITE_URL)}
<meta property="og:type" content="product">
<meta property="og:site_name" content="برفی · Barfi">
<meta property="og:locale" content="${OG_LOCALE[lang]}">
${PAGE_LANGS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${OG_LOCALE[l]}">`).join("\n")}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(SEO[lang].alt(priceFa))}">
<meta property="product:price:amount" content="${SUPER_PRICE_AFN}">
<meta property="product:price:currency" content="AFN">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${ogImage}">
<meta name="twitter:image:alt" content="سوپر برفی · Barfi Super">
<link rel="icon" href="${base}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="${base}favicon-32.png">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<link rel="manifest" href="${base}manifest.webmanifest">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>
${fontFaces}
:root{--blue:#3b78c2;--blue-d:#2a5c99;--blue-l:#e8f2fc;--gold:#f5b301;--gold-d:#c98d00;--ink:#1f2937;--muted:#6b7280;--line:#e5e9f0;--bg:#f6f9fd;--card:#fff;color-scheme:light dark}
*{box-sizing:border-box}html,body{margin:0}
body{font-family:"Vazirmatn Variable","Vazirmatn",system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:var(--ink);background:var(--bg);line-height:1.75;-webkit-font-smoothing:antialiased}
a{color:var(--blue-d);font-weight:700;overflow-wrap:anywhere}
header{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 78%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line);padding:.6rem 1rem}
header .inner,main{max-width:880px;margin:0 auto}
header .inner{display:flex;align-items:center;justify-content:space-between;gap:.8rem;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:.6rem;color:var(--ink);text-decoration:none;font-weight:900;font-size:1.15rem}
.brand img{width:38px;height:38px;border-radius:11px}
nav.langs{display:flex;gap:.25rem;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:.25rem}
nav.langs a{color:var(--muted);border-radius:999px;padding:.2rem .9rem;text-decoration:none}
nav.langs a[aria-current]{background:var(--blue);color:#fff}
main{padding:0 1rem 1rem}
.hero{position:relative;text-align:center;margin:1.2rem 0;padding:1.6rem 1.2rem;border-radius:28px;color:#fff;overflow:hidden;background:radial-gradient(120% 90% at 50% 0,#5d9be3 0,#2a5c99 55%,#1b3f6e 100%)}
.hero .mascot{display:block;margin:0 auto;width:clamp(150px,30vw,210px);height:auto;filter:drop-shadow(0 16px 22px rgba(0,0,0,.25))}
.ribbon{display:inline-block;background:var(--gold);color:#3a2a00;font-weight:900;border-radius:999px;padding:.15rem .9rem;font-size:.85rem}
h1{margin:.4rem 0 .2rem;font-size:clamp(2rem,6vw,2.8rem);line-height:1.2;font-weight:900}
.sub{max-width:560px;margin:.3rem auto 1rem;opacity:.92}
.price{display:inline-flex;align-items:center;gap:.6rem;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);border-radius:22px;padding:.4rem 1.2rem}
.price b{font-size:3.4rem;line-height:1;font-weight:900}
.price>span{display:flex;flex-direction:column;text-align:start;line-height:1.3;font-weight:800}
.price small{font-weight:600;opacity:.85}
.perday{margin:.5rem 0 1rem;opacity:.9;font-weight:700}
.cta{display:inline-flex;justify-content:center;align-items:center;min-height:56px;padding:0 1.6rem;border-radius:18px;background:linear-gradient(180deg,#ffc72c,var(--gold));color:#3a2a00;text-decoration:none;font-weight:900;font-size:1.1rem;box-shadow:0 6px 0 var(--gold-d),0 12px 24px rgba(0,0,0,.2)}
.cta.wide{display:flex;width:100%;margin:1.2rem 0}
.hero .muted{color:#dbe8f7}
.muted{color:var(--muted)}.small{font-size:.85rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:1.2rem 1.4rem;margin:1.2rem 0;box-shadow:0 10px 30px rgba(31,41,55,.05)}
.plans{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}.plans .card{margin:0}
.plan.super{border:2px solid var(--gold)}
h2{margin:.1rem 0 .5rem;font-size:1.25rem;font-weight:900;color:var(--blue-d)}h3{margin:1rem 0 .2rem;font-size:1.05rem}
ul{list-style:none;margin:0;padding:0}li{display:flex;gap:.5rem;align-items:flex-start;margin:.4rem 0}li svg{flex:none;margin-top:.35rem;color:#23894f}
.plan.free li::before{content:"•";color:var(--muted)}
.plan.plus{border:2px solid #8a94a3}.plus-price{font-weight:800;margin:.2rem 0 .5rem}.plus-ads{font-size:.9rem;opacity:.8;margin:.6rem 0 0}
.steps{margin:.2rem 0;padding-inline-start:1.3rem}.steps li{display:list-item}[dir="rtl"] .steps{list-style:persian}
.warn{background:#fff6dd;border-radius:12px;padding:.5rem .8rem;color:#6b4e00;font-weight:700}
.phone{font-size:1.2rem;margin:.4rem 0}
.btn{display:flex;justify-content:center;align-items:center;min-height:48px;border-radius:14px;text-decoration:none;font-weight:800;margin:.4rem 0}
.btn.wa{background:#25d366;color:#fff}.btn.wa.ghost{background:transparent;border:2px solid #25d366;color:#128c4a}
.soon{color:var(--muted)}.soon span{background:var(--blue-l);color:var(--blue-d);border-radius:999px;padding:.05rem .6rem;font-weight:800}
.faq details{margin:.5rem 0;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:.6rem .9rem}
.faq summary{font-weight:800;cursor:pointer}.faq details p{color:var(--muted);margin:.4rem 0 .1rem}
footer{color:var(--muted);font-size:.9rem;text-align:center;padding:.6rem 0 2rem}
@media (prefers-color-scheme:dark){:root{--ink:#e7ecf3;--muted:#9aa4b5;--line:#273246;--bg:#0f1520;--card:#161e2c;--blue-l:#1b2a40;--blue-d:#8ab9ec}.warn{background:#3a2f12;color:#ffd970}}
</style>
</head>
<body>
<header><div class="inner">
<a class="brand" href="${base}"><img src="${base}img/icon-192.png" alt="" width="40" height="40">برفی · Barfi</a>
<nav class="langs" aria-label="Language">${langLinks}</nav>
</div></header>
<main>
${version(lang, fa, base)}
</main>
</body>
</html>
`;
}
