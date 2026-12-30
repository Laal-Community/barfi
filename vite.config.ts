import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { loadEnv } from "vite";
import legacy from "@vitejs/plugin-legacy";
import { readFileSync } from "node:fs";
import { legalPages } from "./src/legal/plugin.ts";
import { cssFallbacks } from "./src/build/cssFallbacks.ts";
import { swNavigateDenylist } from "./src/build/swDenylist.ts";
import { inviteConfig } from "./src/build/inviteConfig.ts";
import { verifyFonts } from "./src/build/verifyFonts.ts";
import { downloadPage } from "./src/download/plugin.ts";
import { seoFiles, ROBOTS_FILE, SITEMAP_FILE } from "./src/build/seo.ts";
import { superPage } from "./src/super/plugin.ts";
import { infoPages, INFO_PAGES } from "./src/pages/plugin.ts";
import { PUBLIC_PAGE_IDS } from "./src/lib/pageRoutes.ts";
import { splashPreload } from "./src/build/splashPreload.ts";
import { assetManifest } from "./src/build/assetManifest.ts";
import { pyodideAssets } from "./src/build/pyodideAssets.ts";

// The app is served from the root (Vercel). BASE_PATH overrides it for hosting under a sub-path.
const base = process.env.BASE_PATH ?? "/";
// `npm run build:android` (BARFI_ANDROID=1) builds the copy that ships inside the Android app: it must also run on old
// Android WebViews (Capacitor 9 supports Chrome 60+), so it adds transpiled legacy chunks and lowers the CSS for them.
const android = process.env.BARFI_ANDROID === "1";
/** The oldest WebView the Android app supports (Capacitor 9: Android 8+, Chrome 60+). */
const ANDROID_TARGETS = ["chrome >= 60", "android >= 60"];

const reEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

const APP_VERSION = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version as string;

export default defineConfig(({ mode }) => ({
  base,
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  plugins: [
    react(),
    // Python for the Python IDE, from the app's own files (src/build/pyodideAssets.ts).
    pyodideAssets(),
    // Plain colour fallbacks in front of color-mix() for browsers and WebViews that do not know it (all builds).
    cssFallbacks(),
    // The splash scene and three.js start downloading with the page (src/build/splashPreload.ts).
    splashPreload(base),
    // asset-manifest.json for the Android app's background download of the characters' 3D (src/build/assetManifest.ts);
    // the Android build leaves those files out of the APK.
    assetManifest({ version: APP_VERSION, android }),
    // Android app only: transpiled + polyfilled chunks for WebViews without modern JavaScript (loaded only there).
    android && legacy({ targets: ANDROID_TARGETS, modernTargets: ["chrome >= 64"], modernPolyfills: true }),
    // Public /privacy and /terms pages (static HTML) and the Google Search Console verification tag (src/legal/plugin.ts).
    downloadPage(),
    // Public /super page: Barfi Super, its price and how to buy it (src/super).
    superPage(),
    // Public /about, /blog and /ads pages in Dari, Pashto (/…/ps) and English (/…/en) (src/pages).
    infoPages(),
    legalPages({ ...loadEnv(mode, process.cwd(), ["VITE_", "NEXT_PUBLIC_"]), ...process.env }),
    // /i/config.js: the Supabase address and public key for the invite page's pending claim (src/build/inviteConfig.ts).
    inviteConfig({ ...loadEnv(mode, process.cwd(), ["VITE_"]), ...process.env }),
    // /verify/fonts.css: the app's Vazirmatn font for the public certificate check page (src/build/verifyFonts.ts).
    verifyFonts(),
    // /robots.txt and /sitemap.xml for search engines, listing this build's public pages (src/build/seo.ts).
    seoFiles(process.env),
    VitePWA({
      // The Android app ships every file in the APK and registers no service worker.
      disable: android,
      registerType: "autoUpdate",
      includeAssets: ["img/*.webp", "img/icon-*.png", "favicon.ico", "favicon-32.png", "apple-touch-icon.png"],
      manifest: {
        name: "Barfi | برفی",
        short_name: "برفی",
        id: base,
        categories: ["education", "productivity"],
        prefer_related_applications: false,
        description: "انگلیسی، آلمانی، ترکی، برنامه‌نویسی و خط شکستهٔ انگلیسی را به فارسی و پښتو یاد بگیر. Learn English, German, Turkish, programming and cursive in Dari and Pashto.",
        lang: "fa",
        dir: "rtl",
        start_url: base,
        scope: base,
        display: "standalone",
        background_color: "#f7f9fc",
        theme_color: "#3b78c2",
        // Long-press the app icon: jump straight to the lesson path or the streak.
        shortcuts: [
          { name: "ادامهٔ درس", short_name: "درس", url: `${base}?view=learn`, icons: [{ src: "img/icon-192.png", sizes: "192x192", type: "image/png" }] },
          { name: "زنجیرهٔ من 🔥", short_name: "زنجیره", url: `${base}?view=profile`, icons: [{ src: "img/icon-192.png", sizes: "192x192", type: "image/png" }] },
        ],
        // The richer install dialog (Chrome on Android and desktop): phone-shaped pictures on mobile, a wide one on desktop.
        screenshots: [
          { src: "screens/narrow-home.webp", sizes: "1080x2400", type: "image/webp", form_factor: "narrow", label: "مسیر یادگیری برفی: هر روز چند دقیقه، یک درس کوتاه" },
          { src: "screens/narrow-profile.webp", sizes: "1080x2400", type: "image/webp", form_factor: "narrow", label: "پروفایل: شخصیت خودت، نشان‌ها، لباس‌ها و زنجیرهٔ روزها" },
          { src: "screens/wide-home.webp", sizes: "1920x1200", type: "image/webp", form_factor: "wide", label: "برفی روی دسکتاپ: مسیر درس، ماموریت‌های امروز و هدف روزانه" },
        ],
        icons: [
          { src: "img/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "img/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "img/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Fonts: woff2 only (every browser that runs a service worker reads woff2).
        // Sounds (48 kHz stereo MP3, see docs/CREDITS.md) are not precached: Safari's <audio> (the iPhone fallback) asks for byte ranges, and a precached
        // file answers a range request with a full 200, which Safari rejects. They get their own cache instead, which
        // answers ranges with 206 and fills on first play (the app fetches them all once audio is unlocked). The app asks for
        // them with ?v=SFX_VERSION (src/lib/sound.ts), so changed sounds get new URLs and never come stale from this cache.
        // + the launch splash's 3D model and its face textures, so a repeat visit has Barfi at once (and offline).
        globPatterns: ["**/*.{js,css,html,webp,png,woff2,svg}", "3d/splash/*.glb", "3d/faces/barfi-splash-face-*.jpg"],
        globIgnores: ["**/*.woff", "pyodide/**", "screens/**"],
        runtimeCaching: [
          {
            // The 3D characters (public/3d: meshopt GLBs ~1.3 MB each and their face textures) are not precached, so
            // an install stays small; each one is cached the first time a 3D moment loads it, then works offline.
            // A RegExp, not a function: a function is copied into sw.js as source, where `base` does not exist (it threw a
            // ReferenceError on every fetch, so the 3D files and sounds were never cached).
            urlPattern: new RegExp(`${reEscape(base)}3d/[^?#]+\\.(?:glb|jpg)(?:[?#]|$)`),
            handler: "CacheFirst",
            options: {
              cacheName: "barfi-3d",
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 60 },
            },
          },
          {
            // Python for the IDE (public/pyodide, ~12 MB): cached the first time the IDE starts, then it runs offline.
            urlPattern: new RegExp(`${reEscape(base)}pyodide/[^?#]+(?:[?#]|$)`),
            handler: "CacheFirst",
            options: { cacheName: "barfi-pyodide", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 12 } },
          },
          {
            urlPattern: new RegExp(`${reEscape(base)}sfx/[^?#]+\\.mp3(?:[?#]|$)`),
            handler: "CacheFirst",
            options: {
              cacheName: "barfi-sfx",
              rangeRequests: true,
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 60 },
            },
          },
        ],
        navigateFallback: "index.html",
        // The legal pages are their own static HTML: never answer them with the app shell. Nor the sign-in bridge page
        // the Barfi apps return through (public/auth/app/index.html), with its ?code=, nor the study buddy invite page (public/i/index.html), nor the public certificate check (public/verify/index.html), nor /.well-known, robots.txt and sitemap.xml (src/build/swDenylist.ts).
        navigateFallbackDenylist: swNavigateDenylist(base, [...PUBLIC_PAGE_IDS, ...INFO_PAGES, "auth/app", "i", "verify", ".well-known", ROBOTS_FILE, SITEMAP_FILE]),
      },
    }),
  ],
  // Lessons load per course and language as separate chunks; the service worker precaches them all for offline use.
  // Android: the modern chunks go to WebViews that pass the legacy plugin's modern check (Chrome 64+), so they are
  // lowered to ES2018 for those; older WebViews get the legacy chunks.
  // The IDE's Python runs in a module worker (src/ide/py.worker.ts).
  worker: { format: "es" },
  build: { chunkSizeWarningLimit: 500, ...(android ? { target: ["chrome64"], cssTarget: ["chrome60"] } : {}) },
  test: { environment: "node", setupFiles: ["src/test/setup.ts"] },
}));
