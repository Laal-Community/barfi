// The public /super page: what Barfi Super (سوپر برفی) adds, its price and how to buy it, in Dari (fa), Pashto (ps)
// and English (en), for search engines and for links shared outside the app. Rendered to static HTML by ./render.ts.
// The app's own Buy Super screen (src/screens/BuySuper.tsx, strings in src/i18n/superPlan.ts) says the same things;
// keep the two in step. ps: needs a native-speaker review (all Pashto strings, Dec 2026).
import { SUPER_PRICE_AFN, SUPER_DAYS, PLUS_PRICE_AFN } from "../lib/superPrice";

export { SUPER_PRICE_AFN, SUPER_DAYS, PLUS_PRICE_AFN };
export const SUPER_PAGE = "super" as const;
/** The app opens straight on Buy Super with this (src/App.tsx). */
export const SUPER_APP_PATH = "?view=super";

/** Public contact numbers for buying Super; the same as src/lib/superPlan.ts (./super.test.ts checks it). */
export const CONTACT = {
  phone: "+93787356841", phoneDisplay: "+93 787 356 841", whatsapp: "https://wa.me/93787356841",
  iranPhone: "+989224003487", iranPhoneDisplay: "+98 922 4003 487", iranWhatsapp: "https://wa.me/989224003487",
  email: "barfi.support@gmail.com",
} as const;

export type SuperLang = "fa" | "ps" | "en";
export const SUPER_LANGS: SuperLang[] = ["fa", "ps", "en"];

export interface SuperPageText {
  langName: string; dir: "rtl" | "ltr";
  title: string; sub: string; ribbon: string;
  currency: string; period: string; perDay(n: string): string;
  cta: string; ctaNote: string;
  benefitsTitle: string; benefits: string[]; freeTitle: string; free: string[];
  /** Barfi Plus (Dec 31 2026): its price and limits are shown; it keeps ads. Same words as src/i18n/plans.ts. */
  plusTitle: string; plusPrice(n: string): string; plusBenefits: string[]; plusAds: string;
  missionTitle: string; missionBody: string; mission: string[];
  howTitle: string; howSteps: string[]; hesabpay: string; comingSoon: string;
  whatsapp: string; iranTitle: string; iranWhatsapp: string; warning: string; afOnly: string;
  faqTitle: string; faq: { q: string; a: string }[];
  download: string; support: string; privacy: string; terms: string; home: string;
}

const fa: SuperPageText = {
  langName: "فارسی", dir: "rtl",
  title: "سوپر برفی", sub: "انرژی بی‌پایان برای درس‌ها، پیام بی‌نهایت و وقت بیشتر برای تماس با استاد برفی.", ribbon: "پیشنهاد ویژه",
  currency: "افغانی", period: "برای ۳۰ روز", perDay: (n) => `روزی کمتر از ${n} افغانی`,
  cta: "سوپر برفی را در اپ بگیر", ctaNote: "برفی باز می‌شود و صفحهٔ خرید سوپر برفی را می‌بینی.",
  benefitsTitle: "با سوپر برفی", benefits: ["انرژی بی‌پایان برای درس‌ها", "وقت بیشتر برای تماس با برفی", "پیام به برفی: بی‌نهایت پیام", "مرور اشتباه‌هایت در تمرین", "امتحان پرش بی‌نهایت", "شال، قاب و رنگ ویژهٔ سوپر"],
  freeTitle: "برنامهٔ رایگان", free: ["روزی ۱ تماس ۲ دقیقه‌ای", "روزی ۵ پیام", "انرژی در ۱۸ ساعت دوباره پر می‌شود", "امتحان پرش: هفته‌ای ۱ بار"],
  plusTitle: "برفی پلاس", plusPrice: (n) => `${n} افغانی برای ۳۰ روز`,
  plusBenefits: ["۲ برابر انرژی (۶۰ به جای ۳۰)", "روزی ۲ تماس ۵ دقیقه‌ای با برفی", "پیام به برفی: روزی ۱۵ پیام", "مرور اشتباه‌هایت در تمرین", "امتحان پرش بی‌نهایت", "نشان تأیید خاکستری کنار نامت"],
  plusAds: "برفی پلاس تبلیغات را برنمی‌دارد.",
  missionTitle: "خرید تو فقط یک اشتراک نیست",
  missionBody: "با هر خرید سوپر برفی به افغانستان کمک می‌کنی که ابزارهای آموزشی باکیفیت‌تر و بهتری داشته باشد. پول تو صرف ساختن برفی و ابزارهای تازه برای مردم ما می‌شود.",
  mission: ["درس‌های تازه و باکیفیت‌تر", "برفی هوشمندتر و صدای بهتر", "ابزارهای آموزشی بیشتر برای افغانستان"],
  howTitle: "چطور بخرم؟",
  howSteps: ["برفی را باز کن و وارد حسابت شو.", "اول در واتس‌اپ پیام بده و ایمیل حساب برفی‌ات را بگو.", "کریدت موبایل را به شماره‌ای که گفته می‌شود بفرست.", "بعد از رسیدن کریدت، سوپر برفی برای حسابت فعال می‌شود."],
  hesabpay: "حساب‌پی (HesabPay)", comingSoon: "به‌زودی",
  whatsapp: "پیام در واتس‌اپ", iranTitle: "اگر در ایران هستید", iranWhatsapp: "هماهنگی در واتس‌اپ (ایران)",
  warning: "مهم: پیش از فرستادن هر چیزی، اول در واتس‌اپ پیام بده.", afOnly: "🇦🇫 فعلاً فقط برای افغانستان",
  faqTitle: "سؤال‌های رایج",
  faq: [
    { q: "سوپر برفی چند است؟", a: "سوپر برفی ۹۹ افغانی برای ۳۰ روز است؛ یعنی روزی کمتر از ۴ افغانی." },
    { q: "سوپر برفی چه چیزی اضافه می‌کند؟", a: "انرژی بی‌پایان برای درس‌ها، پیام بی‌نهایت به برفی و وقت بیشتر برای تماس صوتی با برفی." },
    { q: "آیا خودکار تمدید می‌شود؟", a: "نه. سوپر برفی ۳۰ روز فعال است و هر وقت خواستی دوباره می‌خری." },
    { q: "بدون سوپر برفی هم می‌شود درس خواند؟", a: "بله. درس‌ها رایگان است؛ در برنامهٔ رایگان انرژی بعد از ۱۸ ساعت دوباره پر می‌شود و روزی ۱ تماس و ۵ پیام با برفی داری." },
    { q: "از کشورهای دیگر هم می‌شود سوپر یا پلاس خرید؟", a: "فعلاً نه. سوپر برفی و برفی پلاس فعلاً فقط برای افغانستان است. درس‌های برفی برای همه رایگان است." },
    { q: "چطور پول بدهم؟", a: "فعلاً با کریدت موبایل. اول در واتس‌اپ پیام بده تا مقدار دقیق را بگوییم. پرداخت با حساب‌پی به‌زودی اضافه می‌شود." },
  ],
  download: "دانلود برفی", support: "پشتیبانی", privacy: "پالیسی حریم خصوصی", terms: "شرایط استفاده", home: "برفی",
};

const ps: SuperPageText = {
  langName: "پښتو", dir: "rtl",
  title: "سوپر برفي", sub: "د درسونو لپاره نه ختمېدونکې انرژي، بې‌حده پیغامونه او له برفي استاد سره د زنګ لپاره ډېر وخت.", ribbon: "ځانګړې وړاندیز",
  currency: "افغانۍ", period: "د ۳۰ ورځو لپاره", perDay: (n) => `ورځې له ${n} افغانیو کم`,
  cta: "سوپر برفي په اپ کې واخله", ctaNote: "برفي پرانیستل کېږي او د سوپر برفي د پېرلو پاڼه وینې.",
  benefitsTitle: "له سوپر برفي سره", benefits: ["د درسونو لپاره نه ختمېدونکې انرژي", "له برفي سره د زنګ لپاره ډېر وخت", "برفي ته پیغام: بې‌حده پیغامونه", "په تمرین کې د خپلو تېروتنو بیاکتنه", "بې‌حده د ټوپ ازموینې", "د سوپر ځانګړی شال، چوکاټ او رنګ"],
  freeTitle: "وړیا پلان", free: ["ورځې ۱ زنګ، ۲ دقیقې", "ورځې ۵ پیغامونه", "انرژي په ۱۸ ساعتونو کې بېرته ډکېږي", "د ټوپ ازموینه: اونۍ کې ۱ ځل"],
  plusTitle: "برفي پلس", plusPrice: (n) => `د ۳۰ ورځو لپاره ${n} افغانۍ`,
  plusBenefits: ["دوه چنده انرژي (۶۰ د ۳۰ پر ځای)", "ورځې ۲ زنګونه له برفي سره، هر یو ۵ دقیقې", "برفي ته پیغام: ورځې ۱۵ پیغامونه", "په تمرین کې د خپلو تېروتنو بیاکتنه", "بې‌حده د ټوپ ازموینې", "ستا د نوم تر څنګ خړ تایید نښان"],
  plusAds: "برفي پلس اعلانونه نه لرې کوي.",
  missionTitle: "ستا پېرود یوازې ګډون نه دی",
  missionBody: "د سوپر برفي په هر پېرود سره له افغانستان سره مرسته کوې چې ښه او باکیفیته زده‌کړیز اوزار ولري. ستا پیسې د برفي او زموږ د خلکو لپاره د نویو اوزارونو په جوړولو لګېږي.",
  mission: ["نوي او ښه درسونه", "هوښیار برفي او ښه غږ", "د افغانستان لپاره ډېر زده‌کړیز اوزار"],
  howTitle: "څنګه یې واخلم؟",
  howSteps: ["برفي پرانیزه او خپل حساب ته ننوځه.", "لومړی په واټس‌اپ کې پیغام راکړه او د برفي د حساب برېښنالیک ووایه.", "د موبایل کرېډټ هغې شمېرې ته ولېږه چې درته ویل کېږي.", "کله چې کرېډټ ورسېد، ستا په حساب کې سوپر برفي فعالېږي."],
  hesabpay: "حساب‌پې (HesabPay)", comingSoon: "ژر راځي",
  whatsapp: "په واټس‌اپ پیغام", iranTitle: "که په ایران کې یاست", iranWhatsapp: "په واټس‌اپ کې همغږي (ایران)",
  warning: "مهم: د هر څه له لېږلو مخکې لومړی په واټس‌اپ کې پیغام راکړه.", afOnly: "🇦🇫 اوس مهال یوازې د افغانستان لپاره",
  faqTitle: "عامې پوښتنې",
  faq: [
    { q: "سوپر برفي څو دی؟", a: "سوپر برفي د ۳۰ ورځو لپاره ۹۹ افغانۍ دی؛ یعنې ورځې له ۴ افغانیو کم." },
    { q: "سوپر برفي څه ورزیاتوي؟", a: "د درسونو لپاره نه ختمېدونکې انرژي، برفي ته بې‌حده پیغامونه او له برفي سره د غږیز زنګ لپاره ډېر وخت." },
    { q: "ایا پخپله نوی کېږي؟", a: "نه. سوپر برفي ۳۰ ورځې فعال وي او هر وخت چې دې زړه وي بیا یې اخلې." },
    { q: "له سوپر برفي پرته هم درس ویلی شم؟", a: "هو. درسونه وړیا دي؛ په وړیا پلان کې انرژي له ۱۸ ساعتونو وروسته بېرته ډکېږي او ورځې ۱ زنګ او ۵ پیغامونه لرې." },
    { q: "له نورو هېوادونو هم سوپر یا پلس اخیستلی شم؟", a: "اوس نه. سوپر برفي او برفي پلس اوس مهال یوازې د افغانستان لپاره دي. د برفي درسونه د ټولو لپاره وړیا دي." },
    { q: "پیسې څنګه ورکړم؟", a: "اوس مهال د موبایل کرېډټ په واسطه. لومړی په واټس‌اپ کې پیغام راکړه چې دقیقه اندازه درته ووایو. د حساب‌پې ورکړه ژر ورزیاتېږي." },
  ],
  download: "برفي ډاونلوډ", support: "ملاتړ", privacy: "د محرمیت تګلاره", terms: "د کارونې شرطونه", home: "برفي",
};

const en: SuperPageText = {
  langName: "English", dir: "ltr",
  title: "Barfi Super", sub: "Unlimited energy for lessons, unlimited messages and more call time with Barfi, your tutor.", ribbon: "Special offer",
  currency: "AFN", period: "for 30 days", perDay: (n) => `Less than ${n} AFN a day`,
  cta: "Get Barfi Super in the app", ctaNote: "Barfi opens on the Barfi Super page.",
  benefitsTitle: "With Barfi Super", benefits: ["Unlimited energy for lessons", "More call time with Barfi", "Text Barfi: unlimited messages", "Practise your mistakes", "Unlimited jump exams", "The Super scarf, frame and colour"],
  freeTitle: "Free plan", free: ["1 call a day, 2 minutes", "5 messages a day", "Energy refills in 18 hours", "Jump exams: 1 a week"],
  plusTitle: "Barfi Plus", plusPrice: (n) => `${n} AFN for 30 days`,
  plusBenefits: ["2x energy (60 instead of 30)", "2 calls a day with Barfi, 5 minutes each", "Text Barfi: 15 messages a day", "Practise your mistakes", "Unlimited jump exams", "A gray verified badge by your name"],
  plusAds: "Barfi Plus doesn't remove ads.",
  missionTitle: "More than a subscription",
  missionBody: "Every Barfi Super purchase helps Afghanistan get better, higher-quality learning tools. Your money goes into building Barfi and new tools for our people.",
  mission: ["New, better lessons", "A smarter Barfi with a better voice", "More learning tools for Afghanistan"],
  howTitle: "How to buy",
  howSteps: ["Open Barfi and sign in.", "Message us on WhatsApp first and tell us your Barfi account email.", "Send mobile credit to the number we give you.", "When it arrives, Barfi Super turns on for your account."],
  hesabpay: "HesabPay", comingSoon: "Coming soon",
  whatsapp: "Message on WhatsApp", iranTitle: "If you're in Iran", iranWhatsapp: "Arrange on WhatsApp (Iran)",
  warning: "Important: message us on WhatsApp first, before sending anything.", afOnly: "🇦🇫 Afghanistan only, for now",
  faqTitle: "Common questions",
  faq: [
    { q: "How much is Barfi Super?", a: "Barfi Super is 99 AFN for 30 days: less than 4 AFN a day." },
    { q: "What does Barfi Super add?", a: "Unlimited energy for lessons, unlimited messages to Barfi and more voice-call time with Barfi." },
    { q: "Does it renew automatically?", a: "No. Barfi Super lasts 30 days and you buy it again whenever you want." },
    { q: "Can I learn without Barfi Super?", a: "Yes. The lessons are free; on the free plan energy refills after 18 hours and you get 1 call and 5 messages with Barfi a day." },
    { q: "Can I buy Super or Plus outside Afghanistan?", a: "Not yet. Barfi Super and Barfi Plus are for Afghanistan only for now. Barfi's lessons are free for everyone." },
    { q: "How do I pay?", a: "For now with mobile credit. Message us on WhatsApp first so we can tell you the exact amount. HesabPay is coming soon." },
  ],
  download: "Download Barfi", support: "Support", privacy: "Privacy Policy", terms: "Terms of Service", home: "Barfi",
};

export const SUPER_PAGE_TEXT: Record<SuperLang, SuperPageText> = { fa, ps, en };
