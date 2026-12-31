// The public /download page: the newest Android app (APK) on AppKhana and how to install Barfi as a web app (PWA) on
// Android and iPhone/iPad, in Dari (fa), Pashto (ps) and English (en). Rendered to static HTML by ./render.ts.
// ps: the Pashto strings here are new (Dec 2026) and need a native-speaker review.

/**
 * The newest Android build published on AppKhana. Update ALL of these together whenever a new APK goes live there
 * (read them from the AppKhana page: Version, Updated, Size and SHA-256).
 */
export const APK_RELEASE = {
  version: "0.24.0",
  /** ISO date the version went live on AppKhana. */
  date: "2027-01-01",
  sizeMb: 35,
  url: "https://myappkhana.com/en/app/barfi",
  /** SHA-256 of the signed APK. An APK can't carry its own hash, so the release commit leaves this empty (the page
   *  hides the line) and a commit after the release fills it in for the web. */
  sha256: "d69952253e1382f5c9b1eafe10b4c8835e7f4c202f220d0fe8a973bd53b4ffaf",
} as { version: string; date: string; sizeMb: number; url: string; sha256: string };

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
  /** What Barfi teaches (search engines and new visitors read this before downloading). */
  featuresTitle: string; features: string[];
  /** Alt text of the three screenshots (public/screens: home path, profile, desktop). */
  shotsTitle: string; shots: [string, string, string];
  /** Common questions; the Dari ones also go into the page's FAQPage structured data. */
  faqTitle: string; faq: { q: string; a: string }[];
  /** "Home" in the breadcrumb. */
  home: string;
  /** Footer link to the /super page. */
  superLink: string;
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
  featuresTitle: "با برفی چه یاد می‌گیری؟",
  features: [
    "برنامه‌نویسی از صفر به فارسی و پښتو، و پایتون واقعی که روی همین گوشی می‌نویسی و اجرا می‌کنی.",
    "زبان انگلیسی با شنیدن، صحبت کردن، نوشتن و تمرین خط شکسته (cursive).",
    "زبان آلمانی و ترکی با درس‌های کوتاه روزانه.",
    "استاد برفی: با خود برفی صدا یا پیام بزن و سؤالت را به فارسی، پښتو یا انگلیسی بپرس.",
    "زنجیرهٔ روزها، ماموریت‌های روزانه، لیگ‌ها و تصدیق‌نامه برای هر سطح کامل از A2 به بالا.",
  ],
  shotsTitle: "برفی از نزدیک",
  shots: ["مسیر یادگیری برفی روی موبایل: هر روز یک درس کوتاه", "پروفایل برفی: شخصیت خودت، نشان‌ها و زنجیرهٔ روزها", "برفی روی کمپیوتر: مسیر درس و ماموریت‌های امروز"],
  faqTitle: "سؤال‌های رایج",
  faq: [
    { q: "برفی چیست؟", a: "برفی اپ یادگیری برنامه‌نویسی، زبان انگلیسی، آلمانی و ترکی به فارسی و پښتو است؛ با درس‌های چنددقیقه‌ای و بازی‌گونه. برفی را لعل کامیونیتی در افغانستان ساخته است." },
    { q: "برفی را چطور روی اندروید نصب کنم؟", a: "دکمهٔ اپ‌خانه را بزن تا برفی از اپ‌خانه نصب شود و خودش به‌روز بماند، یا فایل APK را مستقیم دانلود کن و بازش کن. اگر اندروید اجازهٔ نصب از این منبع را خواست، برای همان مرورگر یا فایل‌منیجر اجازه بده." },
    { q: "برفی برای آیفون هم هست؟", a: "برفی اپ App Store ندارد، اما نسخهٔ وب آن را می‌توانی با Safari روی صفحهٔ اصلی آیفون یا آیپد بگذاری و مثل یک اپ از آن استفاده کنی. مراحلش در همین صفحه است." },
    { q: "دانلود برفی پول دارد؟", a: "نه. دانلود و درس‌ها رایگان است. سوپر برفی یک اشتراک اختیاری ۹۹ افغانی برای ۳۰ روز است که امکانات بیشتر می‌دهد." },
    { q: "کدام نسخه جدیدتر است؟", a: "دکمهٔ «دانلود مستقیم» همیشه آخرین فایل APK منتشرشده را می‌دهد. اپ‌خانه هم بعد از بررسی، نسخهٔ جدید را خودش نصب می‌کند." },
  ],
  home: "برفی", superLink: "سوپر برفی",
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
  featuresTitle: "له برفي سره څه زده کوې؟",
  features: [
    "له صفره پروګرام لیکل په پښتو او فارسي، او رښتینی پایتون چې په همدې موبایل یې لیکې او چلوې.",
    "انګلیسي ژبه د اورېدو، خبرو، لیکلو او د cursive لیک تمرین سره.",
    "الماني او ترکي ژبه د لنډو ورځنیو درسونو سره.",
    "برفي استاد: له برفي سره غږیزه اړیکه ونیسه یا پیغام ورکړه او پوښتنه دې په پښتو، فارسي یا انګلیسي وکړه.",
    "د ورځو لړۍ، ورځنۍ دندې، لیګونه او له A2 څخه پورته د هرې بشپړې کچې تصدیق‌نامه.",
  ],
  shotsTitle: "برفي له نږدې",
  shots: ["په موبایل کې د برفي د زده کړې لاره: هره ورځ یو لنډ درس", "د برفي پروفایل: خپل کرکټر، نښانونه او د ورځو لړۍ", "برفي په کمپیوټر کې: د درس لاره او د نن ورځې دندې"],
  faqTitle: "عامې پوښتنې",
  faq: [
    { q: "برفي څه شی دی؟", a: "برفي په پښتو او فارسي کې د پروګرام لیکلو، انګلیسي، الماني او ترکي ژبې د زده کړې اپ دی؛ د څو دقیقو لوبې ته ورته درسونو سره. برفي لعل کمیونټي په افغانستان کې جوړ کړی." },
    { q: "برفي په اندروید کې څنګه نصب کړم؟", a: "د اپ‌خانې تڼۍ ووهه چې برفي له اپ‌خانې نصب شي او پخپله تازه پاتې شي، یا د APK فایل مستقیم ډاونلوډ او پرانیزه. که اندروید د دې سرچینې د نصب اجازه وغوښته، همغه براوزر یا فایل منیجر ته اجازه ورکړه." },
    { q: "برفي د آیفون لپاره هم شته؟", a: "برفي د App Store اپ نه لري، خو د هغه وېب نسخه د Safari له لارې د آیفون یا آیپډ اصلي پاڼې ته اچولی شې او د اپ په څېر یې کارولی شې. ګامونه یې په همدې پاڼه کې دي." },
    { q: "د برفي ډاونلوډ پیسې لري؟", a: "نه. ډاونلوډ او درسونه وړیا دي. سوپر برفي د ۳۰ ورځو لپاره ۹۹ افغانۍ اختیاري ګډون دی چې نورې اسانتیاوې ورکوي." },
    { q: "کومه نسخه نوې ده؟", a: "د «مستقیم ډاونلوډ» تڼۍ تل وروستی خپور شوی APK فایل درکوي. اپ‌خانه هم له کتنې وروسته نوې نسخه پخپله نصبوي." },
  ],
  home: "برفي", superLink: "سوپر برفي",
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
  featuresTitle: "What you learn with Barfi",
  features: [
    "Programming from zero in Dari and Pashto, with real Python you write and run on your phone.",
    "English with listening, speaking, writing and cursive handwriting practice.",
    "German and Turkish in short daily lessons.",
    "Barfi tutor: call or message Barfi and ask in Dari, Pashto or English.",
    "Streaks, daily quests, leagues and a certificate for each whole level from A2 up.",
  ],
  shotsTitle: "A closer look",
  shots: ["Barfi's learning path on a phone: one short lesson a day", "Barfi profile: your own character, badges and streak", "Barfi on a computer: the lesson path and today's quests"],
  faqTitle: "Common questions",
  faq: [
    { q: "What is Barfi?", a: "Barfi is an app for learning programming, English, German and Turkish in Dari and Pashto, with short, game-like lessons. It is made by Laal Community in Afghanistan." },
    { q: "How do I install Barfi on Android?", a: "Tap AppKhana to install Barfi from AppKhana, where it keeps itself up to date, or download the APK file directly and open it. If Android asks to allow installs from this source, allow it for that browser or file manager." },
    { q: "Is Barfi on iPhone?", a: "Barfi has no App Store app, but you can add its web app to your iPhone or iPad home screen with Safari and use it like an app. The steps are on this page." },
    { q: "Does downloading Barfi cost money?", a: "No. The download and the lessons are free. Barfi Super is an optional subscription, 99 AFN for 30 days, with extra features." },
    { q: "Which version is the newest?", a: "The Direct download button always gives the newest published APK. AppKhana installs a new version by itself once it has checked it." },
  ],
  home: "Barfi", superLink: "Barfi Super",
};

export const DOWNLOAD_TEXT: Record<DownloadLang, DownloadText> = { fa, ps, en };
