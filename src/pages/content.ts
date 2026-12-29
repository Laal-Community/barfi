// The public info pages of the website: /about (درباره ما), /blog and /ads, each in Dari (default, at /about),
// Pashto (/about/ps) and English (/about/en). Rendered to static HTML by ./render.ts, built by ./plugin.ts.
// Blog and Ads are "coming soon" pages for now. ps: needs a native-speaker review (all Pashto strings, Dec 2026).
import { SITE_URL } from "../legal/content.ts";

export { SITE_URL };
export type InfoLang = "fa" | "ps" | "en";
export const INFO_LANGS: InfoLang[] = ["fa", "ps", "en"];
export type InfoPageId = "about" | "blog" | "ads";
export const INFO_PAGES: InfoPageId[] = ["about", "blog", "ads"];
export const LAAL_GITHUB = "https://github.com/Laal-Community";
export const SUPPORT_EMAIL = "barfi.support@gmail.com";
export const APPKHANA_URL = "https://myappkhana.com/fa/app/barfi";

/** The address of a page in a language: Dari has none of its own ("/about"), the others add theirs ("/about/ps"). */
export const infoPath = (page: InfoPageId, lang: InfoLang) => (lang === "fa" ? page : `${page}/${lang}`);

export interface LangMeta { name: string; dir: "rtl" | "ltr"; locale: string; brand: string; home: string; madeBy: string; laal: string; pages: Record<InfoPageId | "terms" | "privacy", string>; soon: string; contact: string }

export const LANG_META: Record<InfoLang, LangMeta> = {
  fa: { name: "فارسی", dir: "rtl", locale: "fa_AF", brand: "Barfi | برفی", home: "صفحهٔ اول", madeBy: "ساخت", laal: "لعل کامیونیتی", pages: { about: "درباره ما", blog: "بلاگ", ads: "تبلیغات", terms: "شرایط استفاده", privacy: "حریم خصوصی" }, soon: "به‌زودی", contact: "تماس" },
  ps: { name: "پښتو", dir: "rtl", locale: "ps_AF", brand: "Barfi | برفي", home: "لومړی مخ", madeBy: "جوړونه:", laal: "لعل کمیونټي", pages: { about: "زموږ په اړه", blog: "بلاګ", ads: "اعلانونه", terms: "د کارونې شرطونه", privacy: "محرمیت" }, soon: "ډېر ژر", contact: "اړیکه" },
  en: { name: "English", dir: "ltr", locale: "en_GB", brand: "Barfi | برفی", home: "Home", madeBy: "Made by", laal: "Laal Community", pages: { about: "About us", blog: "Blog", ads: "Advertise", terms: "Terms", privacy: "Privacy" }, soon: "Coming soon", contact: "Contact" },
};

export interface AboutText {
  title: string; description: string; keywords: string;
  h1: string; lead: string;
  whatTitle: string; what: string[];
  whyTitle: string; why: string;
  howTitle: string; how: string[];
  whoTitle: string; who: string; github: string;
  cta: string; download: string;
}

export const ABOUT: Record<InfoLang, AboutText> = {
  fa: {
    title: "درباره برفی | Barfi | برفی — یادگیری زبان و برنامه‌نویسی به فارسی و پښتو",
    description: "برفی (Barfi) اپ رایگان آموزشی لعل کامیونیتی است: انگلیسی از الفبا تا C1، آلمانی، ترکی، برنامه‌نویسی پایتون و خط شکستهٔ انگلیسی، به فارسی و پښتو، با درس‌های کوتاه و استاد هوشمند برفی.",
    keywords: "درباره برفی, Barfi, برفی, لعل کامیونیتی, آموزش انگلیسی به فارسی, آموزش به پښتو, اپ آموزشی افغانستان, آموزش برنامه‌نویسی",
    h1: "درباره برفی",
    lead: "برفی یک پلنگ برفی است که با تو درس می‌خواند. هدف ما ساده است: هر کسی بتواند به زبان خودش، روزی چند دقیقه، چیز تازه‌ای یاد بگیرد.",
    whatTitle: "در برفی چه یاد می‌گیری؟",
    what: ["انگلیسی از الفبا تا سطح C1، با گواهی‌نامه", "آلمانی و ترکی", "برنامه‌نویسی پایتون و مهندسی نرم‌افزار", "خط شکستهٔ انگلیسی در ۲۱ درس", "همهٔ درس‌ها به فارسی و پښتو"],
    whyTitle: "چرا برفی را ساختیم؟",
    why: "بیشتر اپ‌های آموزشی برای فارسی‌زبانان و پښتوزبانان افغانستان ساخته نشده‌اند. برفی را ساختیم تا درس‌ها به زبان خودت باشد، بدون اینترنت هم کار کند و یادگیری مثل بازی شیرین باشد.",
    howTitle: "برفی چطور کار می‌کند؟",
    how: ["درس‌های کوتاه و بازی‌گونه، روزی چند دقیقه", "استاد هوشمند برفی برای پیام و تماس و تمرین گفتگو", "کار بدون اینترنت بعد از دانلود درس‌ها", "رایگان؛ سوپر برفی برای امکانات بیشتر"],
    whoTitle: "سازنده: لعل کامیونیتی",
    who: "برفی پروژهٔ لعل کامیونیتی است؛ گروهی که ابزارهای آموزشی و نرم‌افزاری برای فارسی‌زبانان و پښتوزبانان می‌سازد.",
    github: "لعل کامیونیتی در گیت‌هاب",
    cta: "شروع یادگیری با برفی", download: "دانلود اپ اندروید",
  },
  ps: {
    title: "د برفي په اړه | Barfi | برفي — په دري او پښتو کې د ژبې او پروګرامینګ زده کړه",
    description: "برفي (Barfi) د لعل کمیونټي وړیا زده‌کړیز اپ دی: انګلیسي له الفبا تر C1، الماني، ترکي، د پایتون پروګرامینګ او انګلیسي کرسیو لیک، په دري او پښتو، له لنډو درسونو او هوښیار ښوونکي برفي سره.",
    keywords: "د برفي په اړه, Barfi, برفي, لعل کمیونټي, په پښتو انګلیسي زده کړه, د افغانستان زده‌کړیز اپ, پروګرامینګ",
    h1: "د برفي په اړه",
    lead: "برفي یو د واورې پړانګ دی چې له تا سره درس وايي. زموږ موخه ساده ده: هر څوک دې په خپله ژبه، هره ورځ څو دقیقې، یو نوی شی زده کړي.",
    whatTitle: "په برفي کې څه زده کوې؟",
    what: ["انګلیسي له الفبا تر C1 کچې، له سند سره", "الماني او ترکي", "د پایتون پروګرامینګ او سافټویر انجینري", "انګلیسي کرسیو لیک په ۲۱ درسونو کې", "ټول درسونه په دري او پښتو"],
    whyTitle: "ولې مو برفي جوړ کړ؟",
    why: "ډېری زده‌کړیز اپونه د افغانستان د دري او پښتو ویونکو لپاره نه دي جوړ شوي. برفي مو جوړ کړ چې درسونه ستا په ژبه وي، پرته له انټرنېټه هم کار وکړي او زده کړه د لوبې په څېر خوږه وي.",
    howTitle: "برفي څنګه کار کوي؟",
    how: ["لنډ او لوبې ته ورته درسونه، هره ورځ څو دقیقې", "هوښیار ښوونکی برفي د پیغام، زنګ او خبرو د تمرین لپاره", "د درسونو له ښکته کولو وروسته پرته له انټرنېټه", "وړیا؛ سوپر برفي د نورو امکاناتو لپاره"],
    whoTitle: "جوړوونکی: لعل کمیونټي",
    who: "برفي د لعل کمیونټي پروژه ده؛ یوه ډله چې د دري او پښتو ویونکو لپاره زده‌کړیز او سافټویري وسایل جوړوي.",
    github: "لعل کمیونټي په ګیټ‌هب کې",
    cta: "له برفي سره زده کړه پیل کړه", download: "د اندروید اپ ښکته کړه",
  },
  en: {
    title: "About Barfi | Barfi | برفی — learn languages and coding in Dari and Pashto",
    description: "Barfi is a free learning app by Laal Community: English from the alphabet to C1, German, Turkish, Python programming and English cursive, taught in Dari and Pashto, with short lessons and an AI tutor.",
    keywords: "about Barfi, Barfi app, Laal Community, learn English in Dari, learn English in Pashto, Afghanistan education app, learn Python",
    h1: "About Barfi",
    lead: "Barfi is a snow leopard who studies with you. Our goal is simple: anyone should be able to learn something new in their own language, a few minutes a day.",
    whatTitle: "What can you learn?",
    what: ["English from the alphabet to C1, with certificates", "German and Turkish", "Python programming and software engineering", "English cursive handwriting in 21 lessons", "Every lesson in Dari and Pashto"],
    whyTitle: "Why we built Barfi",
    why: "Most learning apps are not made for Dari and Pashto speakers in Afghanistan. We built Barfi so lessons are in your language, work without internet, and feel like a game.",
    howTitle: "How Barfi works",
    how: ["Short, game-like lessons, a few minutes a day", "Barfi, the AI tutor, for messages, calls and speaking practice", "Works offline once lessons are downloaded", "Free; Barfi Super adds more"],
    whoTitle: "Made by Laal Community",
    who: "Barfi is a Laal Community project: a group building learning and software tools for Dari and Pashto speakers.",
    github: "Laal Community on GitHub",
    cta: "Start learning with Barfi", download: "Get the Android app",
  },
};

export interface SoonText { title: string; description: string; h1: string; body: string; note: string }

export const SOON: Record<"blog" | "ads", Record<InfoLang, SoonText>> = {
  blog: {
    fa: { title: "بلاگ برفی | Barfi | برفی — به‌زودی", description: "بلاگ برفی به‌زودی: نکته‌های یادگیری انگلیسی، آلمانی، ترکی و برنامه‌نویسی به فارسی و پښتو، و خبرهای تازهٔ برفی.", h1: "بلاگ برفی", body: "به‌زودی اینجا نکته‌های یادگیری زبان و برنامه‌نویسی و خبرهای تازهٔ برفی را می‌خوانی.", note: "تا آن وقت، با برفی درس بخوان." },
    ps: { title: "د برفي بلاګ | Barfi | برفي — ډېر ژر", description: "د برفي بلاګ ډېر ژر: د انګلیسي، الماني، ترکي او پروګرامینګ د زده کړې لارښوونې په دري او پښتو، او د برفي نوي خبرونه.", h1: "د برفي بلاګ", body: "ډېر ژر به دلته د ژبې او پروګرامینګ د زده کړې لارښوونې او د برفي نوي خبرونه ولولې.", note: "تر هغه وخته له برفي سره درس ووایه." },
    en: { title: "Barfi Blog | Barfi | برفی — coming soon", description: "The Barfi blog is coming soon: tips for learning English, German, Turkish and coding in Dari and Pashto, and news from Barfi.", h1: "Barfi Blog", body: "Soon you will find tips for learning languages and coding, and news from Barfi, here.", note: "Until then, keep learning with Barfi." },
  },
  ads: {
    fa: { title: "تبلیغات در برفی | Barfi | برفی — به‌زودی", description: "تبلیغات در برفی به‌زودی: کسب‌وکار یا آموزشگاهت را به یادگیرندگان فارسی‌زبان و پښتوزبان معرفی کن.", h1: "تبلیغات در برفی", body: "به‌زودی می‌توانی کسب‌وکار یا آموزشگاهت را به یادگیرندگان برفی معرفی کنی.", note: "برای همکاری از حالا ایمیل بزن:" },
    ps: { title: "په برفي کې اعلانونه | Barfi | برفي — ډېر ژر", description: "په برفي کې اعلانونه ډېر ژر: خپل کاروبار یا زده‌کړیز مرکز د دري او پښتو ژبو زده‌کوونکو ته وروپېژنه.", h1: "په برفي کې اعلانونه", body: "ډېر ژر به وکولای شې خپل کاروبار یا زده‌کړیز مرکز د برفي زده‌کوونکو ته وروپېژنې.", note: "د همکارۍ لپاره له اوس څخه برېښنالیک راولېږه:" },
    en: { title: "Advertise on Barfi | Barfi | برفی — coming soon", description: "Advertising on Barfi is coming soon: introduce your business or school to Dari and Pashto speaking learners.", h1: "Advertise on Barfi", body: "Soon you will be able to introduce your business or school to Barfi's learners.", note: "To work with us, email now:" },
  },
};
