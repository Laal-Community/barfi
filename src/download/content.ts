// The public /download page: the newest Android app (APK) on AppKhana and how to install Barfi as a web app (PWA) on
// Android and iPhone/iPad, in Dari (fa), Pashto (ps) and English (en). Rendered to static HTML by ./render.ts.
// ps: the Pashto strings here are new (Dec 2026) and need a native-speaker review.

/**
 * The newest Android build published on AppKhana. Update ALL of these together whenever a new APK goes live there
 * (read them from the AppKhana page: Version, Updated, Size and SHA-256).
 */
export const APK_RELEASE = {
  version: "0.20.0",
  /** ISO date the version went live on AppKhana. */
  date: "2026-12-27",
  sizeMb: 32,
  url: "https://myappkhana.com/en/app/barfi",
  sha256: "a4a3a8e3e513e690f326891050aca00c935e0bd9c34769463b7e93d64677b1de",
} as const;

/** Always the newest GitHub release's APK (every release carries barfi.apk). */
export const DIRECT_APK_URL = "https://github.com/Laal-Community/barfi/releases/latest/download/barfi.apk";
/** Read by the page's script to show the newest release's version next to the direct download. */
export const LATEST_RELEASE_API = "https://api.github.com/repos/Laal-Community/barfi/releases/latest";

export type DownloadLang = "fa" | "ps" | "en";
export const DOWNLOAD_LANGS: DownloadLang[] = ["fa", "ps", "en"];

export interface DownloadText {
  langName: string; dir: "rtl" | "ltr";
  title: string; sub: string;
  apkTitle: string; apkBody: string; version(v: string): string; updated(d: string): string; size(n: string): string;
  apkButton: string; apkNote: string; sha: string;
  /** Direct APK from the newest GitHub release. */
  directButton: string; directNote: string; downloading: string; storeLabel: string; storeName: string; directLabel: string;
  /** What 3D Barfi says above the buttons. */
  say: string;
  pwaTitle: string; pwaBody: string;
  androidTitle: string; android: string[];
  iosTitle: string; ios: string[]; iosNote: string;
  openApp: string; privacy: string; terms: string; support: string; languages: string;
}

const fa: DownloadText = {
  langName: "فارسی", dir: "rtl",
  title: "دانلود برفی",
  sub: "برفی را روی موبایلت نصب کن: اپ اندروید از اپ‌خانه، یا نسخهٔ وب (PWA) روی اندروید و آیفون.",
  apkTitle: "اپ اندروید (APK)",
  apkBody: "جدیدترین نسخهٔ برفی برای اندروید در اپ‌خانه است؛ فروشگاه اپ افغانستان که هر اپ را بررسی می‌کند و خودش به‌روز می‌کند.",
  version: (v) => `نسخهٔ ${v}`, updated: (d) => `به‌روز شده: ${d}`, size: (n) => `حجم: ${n} مگابایت`,
  apkButton: "دانلود از اپ‌خانه",
  directButton: "دانلود مستقیم", directNote: "فایل APK از آخرین نسخهٔ برفی در GitHub", downloading: "دانلود شروع شد…",
  storeLabel: "دانلود از", storeName: "اپ‌خانه", directLabel: "فایل APK",
  say: "بیا با هم یاد بگیریم! برفی را دانلود کن 👇",
  apkNote: "اگر اپ‌خانه را داری، این صفحه در خود اپ‌خانه باز می‌شود.",
  sha: "SHA-256 فایل",
  pwaTitle: "نصب نسخهٔ وب (PWA)",
  pwaBody: "بدون دانلود فایل هم می‌توانی برفی را مثل یک اپ روی صفحهٔ اصلی موبایلت بگذاری. درس‌ها بعد از نصب بدون انترنت هم کار می‌کنند.",
  androidTitle: "اندروید (Chrome)",
  android: [
    "barfiaf.vercel.app را در Chrome باز کن.",
    "اگر پیام «نصب برفی» آمد، «نصب» را بزن.",
    "اگر نیامد، منوی ⋮ بالای صفحه را بزن و «نصب اپ» یا «افزودن به صفحهٔ اصلی» را انتخاب کن.",
    "«نصب» را بزن. آیکون برفی روی صفحهٔ اصلی می‌آید.",
  ],
  iosTitle: "آیفون و آیپد (Safari)",
  ios: [
    "barfiaf.vercel.app را در Safari باز کن.",
    "دکمهٔ اشتراک‌گذاری (مربع با فلش رو به بالا) را بزن.",
    "پایین بیا و «Add to Home Screen» یا «افزودن به صفحهٔ اصلی» را بزن.",
    "«Add» یا «افزودن» را بزن. آیکون برفی روی صفحهٔ اصلی می‌آید.",
  ],
  iosNote: "در آیفون فقط Safari این کار را می‌کند. برفی برای آیفون اپ جدا (App Store) ندارد.",
  openApp: "باز کردن برفی", privacy: "پالیسی حریم خصوصی", terms: "شرایط استفاده", support: "پشتیبانی", languages: "زبان",
};

const ps: DownloadText = {
  langName: "پښتو", dir: "rtl",
  title: "برفي ډاونلوډ کړئ",
  sub: "برفي په خپل موبایل نصب کړه: د اپ‌خانې اندروید اپ، یا په اندروید او آیفون کې وېب نسخه (PWA).",
  apkTitle: "اندروید اپ (APK)",
  apkBody: "د اندروید لپاره د برفي نوې نسخه په اپ‌خانه کې ده؛ د افغانستان د اپونو پلورنځی چې هر اپ ګوري او پخپله یې تازه کوي.",
  version: (v) => `نسخه ${v}`, updated: (d) => `تازه شوې: ${d}`, size: (n) => `حجم: ${n} مېګابایټه`,
  apkButton: "له اپ‌خانې ډاونلوډ",
  directButton: "مستقیم ډاونلوډ", directNote: "د GitHub له وروستۍ نسخې د APK فایل", downloading: "ډاونلوډ پیل شو…",
  storeLabel: "ډاونلوډ له", storeName: "اپ‌خانه", directLabel: "APK فایل",
  say: "راځه چې یوځای زده کړو! برفي ډاونلوډ کړه 👇",
  apkNote: "که اپ‌خانه لرې، دا پاڼه په اپ‌خانه کې پرانیستل کېږي.",
  sha: "د فایل SHA-256",
  pwaTitle: "د وېب نسخې (PWA) نصبول",
  pwaBody: "له فایل ډاونلوډ پرته هم برفي د اپ په څېر د موبایل اصلي پاڼې ته اچولی شې. له نصب وروسته درسونه بې انټرنېټه هم کار کوي.",
  androidTitle: "اندروید (Chrome)",
  android: [
    "barfiaf.vercel.app په Chrome کې پرانیزه.",
    "که «برفي نصب کړه» پیغام راغی، «نصب» ووهه.",
    "که رانغی، د پاڼې پورته ⋮ مېنو ووهه او «اپ نصب کړه» یا «اصلي پاڼې ته ورزیات کړه» وټاکه.",
    "«نصب» ووهه. د برفي آیکون اصلي پاڼې ته راځي.",
  ],
  iosTitle: "آیفون او آیپډ (Safari)",
  ios: [
    "barfiaf.vercel.app په Safari کې پرانیزه.",
    "د شریکولو تڼۍ (څلورګوټی چې غشی یې پورته دی) ووهه.",
    "ښکته لاړ شه او «Add to Home Screen» ووهه.",
    "«Add» ووهه. د برفي آیکون اصلي پاڼې ته راځي.",
  ],
  iosNote: "په آیفون کې یوازې Safari دا کار کوي. برفي د آیفون لپاره جلا اپ (App Store) نه لري.",
  openApp: "برفي پرانیزئ", privacy: "د محرمیت تګلاره", terms: "د کارونې شرطونه", support: "ملاتړ", languages: "ژبه",
};

const en: DownloadText = {
  langName: "English", dir: "ltr",
  title: "Download Barfi",
  sub: "Get Barfi on your phone: the Android app from AppKhana, or the web app (PWA) on Android and iPhone.",
  apkTitle: "Android app (APK)",
  apkBody: "The newest Barfi for Android is on AppKhana, Afghanistan's app store, which checks every app and keeps it up to date.",
  version: (v) => `Version ${v}`, updated: (d) => `Updated ${d}`, size: (n) => `${n} MB`,
  apkButton: "Download on AppKhana",
  directButton: "Direct download", directNote: "The APK file from Barfi's newest GitHub release", downloading: "Download started…",
  storeLabel: "Get it on", storeName: "AppKhana", directLabel: "APK file",
  say: "Let's learn together! Download me 👇",
  apkNote: "If you already have AppKhana, the page opens there.",
  sha: "File SHA-256",
  pwaTitle: "Install the web app (PWA)",
  pwaBody: "No file to download: put Barfi on your home screen like an app. After installing, lessons work without internet too.",
  androidTitle: "Android (Chrome)",
  android: [
    "Open barfiaf.vercel.app in Chrome.",
    "If an \"Install Barfi\" prompt appears, tap Install.",
    "If not, tap the ⋮ menu at the top and choose \"Install app\" or \"Add to Home screen\".",
    "Tap Install. The Barfi icon appears on your home screen.",
  ],
  iosTitle: "iPhone and iPad (Safari)",
  ios: [
    "Open barfiaf.vercel.app in Safari.",
    "Tap the Share button (the square with an arrow pointing up).",
    "Scroll down and tap \"Add to Home Screen\".",
    "Tap Add. The Barfi icon appears on your home screen.",
  ],
  iosNote: "On iPhone only Safari can do this. Barfi has no separate App Store app.",
  openApp: "Open Barfi", privacy: "Privacy Policy", terms: "Terms of Service", support: "Support", languages: "Language",
};

export const DOWNLOAD_TEXT: Record<DownloadLang, DownloadText> = { fa, ps, en };
