// Words and dates for share cards and certificates, in Dari, Pashto and English. Pure (no app imports), so the same
// text can be rendered in the app and by scripts that make sample images.
export type CardLang = "fa" | "ps" | "en";

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
/** Digits in the language's own numerals (Dari and Pashto use Eastern Arabic-Indic digits). */
export const num = (lang: CardLang, v: string | number) =>
  lang === "en" ? String(v) : String(v).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
export const isRtl = (lang: CardLang) => lang !== "en";

// Afghanistan's solar months (Hamal…Hut) and the Gregorian months as they are written in Afghanistan.
const SOLAR_MONTHS: Record<"fa" | "ps", string[]> = {
  fa: ["حمل", "ثور", "جوزا", "سرطان", "اسد", "سنبله", "میزان", "عقرب", "قوس", "جدی", "دلو", "حوت"],
  ps: ["وری", "غویی", "غبرګولی", "چنګاښ", "زمری", "وږی", "تله", "لړم", "لیندۍ", "مرغومی", "سلواغه", "کب"],
};
const GREG_MONTHS: Record<CardLang, string[]> = {
  fa: ["جنوری", "فبروری", "مارچ", "اپریل", "می", "جون", "جولای", "اگست", "سپتمبر", "اکتوبر", "نومبر", "دسمبر"],
  ps: ["جنوري", "فبروري", "مارچ", "اپرېل", "مۍ", "جون", "جولای", "اګست", "سپتمبر", "اکتوبر", "نومبر", "ډسمبر"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

const div = (a: number, b: number) => Math.trunc(a / b);
/** Gregorian → Solar Hijri (the calendar used in Afghanistan), by the standard 33-year-cycle arithmetic. */
export function toSolarHijri(gy: number, gm: number, gd: number): { y: number; m: number; d: number } {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days = 355666 + 365 * gy + div(gy2 + 3, 4) - div(gy2 + 99, 100) + div(gy2 + 399, 400) + gd + gdm[gm - 1];
  let jy = -1595 + 33 * div(days, 12053);
  days %= 12053;
  jy += 4 * div(days, 1461);
  days %= 1461;
  if (days > 365) { jy += div(days - 1, 365); days = (days - 1) % 365; }
  const m = days < 186 ? 1 + div(days, 31) : 7 + div(days - 186, 30);
  const d = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { y: jy, m, d };
}

/** "YYYY-MM-DD" (local day) → the date as people write it: solar date first in Dari/Pashto, then the Gregorian date. */
export function formatDate(day: string, lang: CardLang): { local: string; gregorian: string } {
  const [y, m, d] = day.split("-").map(Number);
  const gregorian = lang === "en" ? `${d} ${GREG_MONTHS.en[m - 1]} ${y}` : `${num(lang, d)} ${GREG_MONTHS[lang][m - 1]} ${num(lang, y)}`;
  if (lang === "en") return { local: gregorian, gregorian };
  const s = toSolarHijri(y, m, d);
  return { local: `${num(lang, s.d)} ${SOLAR_MONTHS[lang][s.m - 1]} ${num(lang, s.y)}`, gregorian };
}

/** "۲۴ – ۳۰ قوس ۱۴۰۵" / "14 – 20 December 2026": a week as one short range (month and year once when they match). */
export function formatRange(start: string, end: string, lang: CardLang): string {
  const a = formatDate(start, lang).local.split(" "), b = formatDate(end, lang).local.split(" ");
  if (a[2] !== b[2]) return `${a.join(" ")} – ${b.join(" ")}`;
  if (a[1] !== b[1]) return `${a[0]} ${a[1]} – ${b.join(" ")}`;
  return `${a[0]} – ${b.join(" ")}`;
}

// Track (level) names in English: the app's content names courses and levels only in Dari and Pashto.
const COURSE_EN: Record<string, string> = { code: "Software Engineering", en: "English", de: "German", tr: "Turkish" };
const LEVEL_EN: Record<string, string> = { "مقدماتی": "Basics", "متوسط": "Intermediate", "پیشرفته": "Advanced",
  // Software engineering sub-courses (their Dari titles)
  "مقدمهٔ برنامه‌نویسی": "Foundations", "وب": "Web", "Python": "Python", "ساختار داده": "Data Structures", "الگوریتم": "Algorithms", "علم داده": "Data Science", "دسترسی‌پذیری": "Accessibility", "SEO": "SEO", "Git و GitHub": "Git and GitHub", "SQL و پایگاه داده": "SQL and Databases", "هوش مصنوعی برای همه": "AI for Everybody",
  // English sub-course
  "خوش‌نویسی": "Cursive Handwriting" };
export const courseNameEn = (course: string) => COURSE_EN[course] ?? "Barfi";
/** "Python Basics", "English A1", "German B1". `levelFa` is the level's Dari name (or a CEFR code). */
export const trackNameEn = (course: string, levelFa: string) => `${courseNameEn(course)} ${LEVEL_EN[levelFa] ?? levelFa}`.trim();

const T = {
  fa: {
    brand: "برفی",
    streakKicker: "دستاورد تازه",
    streakLabel: "روز پیاپی",
    streakLine: (name: string) => (name ? `${name} هر روز با برفی یاد می‌گیرد` : "هر روز با برفی یاد می‌گیرم"),
    unitKicker: "بخش تمام شد!",
    unitSub: (course: string, n: string) => `${course} · بخش ${n}`,
    unitLine: (name: string) => (name ? `${name} این بخش را تمام کرد` : "این بخش را تمام کردم"),
    tagline: "برنامه‌نویسی، انگلیسی، آلمانی و ترکی به زبان خودت",
    adTitle: "اپ برفی را نصب کن", adCta: "دانلود رایگان · اندروید", certApp: "اپ برفی · اندروید",
    certTitle: "گواهی‌نامهٔ پایان دوره",
    certGiven: "این گواهی‌نامه تقدیم می‌شود به",
    certDid: (track: string) => `که دورهٔ «${track}» را در برفی با موفقیت به پایان رساند.`,
    certDate: "تاریخ",
    certId: "شناسهٔ گواهی‌نامه",
    certVerify: "تأیید آنلاین: کد را اسکن کنید", verifyTitle: "تأیید یک گواهی‌نامه", verifySub: "شناسهٔ تأیید پایین هر گواهی‌نامه کنار کد QR است.", verifyGo: "بررسی", verifyBad: "شناسه ۱۶ حرف و عدد است.",
    verifyLink: "لینک تأیید",
    // Sheet (UI)
    share: "اشتراک‌گذاری", save: "ذخیره", pdf: "PDF", png: "تصویر", close: "بستن",
    readyTitle: "کارتت آماده است!", readySub: "به دوستانت نشان بده چقدر پیش رفته‌ای.",
    certReady: "گواهی‌نامه‌ات آماده است!", certReadySub: "نامت را بررسی کن و گواهی‌نامه را دانلود کن.",
    nameLabel: "نام روی گواهی‌نامه",
    saved: "ذخیره شد", failed: "نشد. دوباره امتحان کن.", making: "در حال ساختن…",
    cardsTitle: "کارت‌های اشتراک", certsTitle: "گواهی‌نامه‌ها",
    noCerts: "با تمام کردن یک سطح کامل از A2 به بالا، یا یک دورهٔ کامل برنامه‌نویسی، گواهی‌نامه می‌گیری.",
    sampleBadge: "نمونه", previewTitle: "گواهی‌نامهٔ تو این شکلی می‌شود", howTitle: "چطور به دستش بیاوری",
    howSteps: ["یک سطح کامل از A2 به بالا (A2، B1، B2، C1) یا یک دورهٔ کامل برنامه‌نویسی را انتخاب کن.", "همهٔ فصل‌ها را تمام کن و امتحان پایانی را قبول شو.", "۲ دوست را دعوت کن تا گواهی‌نامه‌ات با نام خودت باز شود."],
    nextCert: "گواهی‌نامهٔ بعدی تو", unitsDone: (n: string, m: string) => `${n} از ${m} فصل`, finalLeft: "فقط امتحان پایانی مانده!",
    streakChip: (n: string) => `${n} روز`, langEn: "English",
    recapKicker: "خلاصهٔ هفتهٔ من", recapLessons: "درس", recapMinutes: "دقیقه یادگیری", recapAccuracy: "دقت",
    recapGoal: "روز به هدف رسیدم", recapDays: "روز یادگیری", recapTop: "بیشتر از همه:", recapLine: (name: string) => (name ? `هفتهٔ ${name} با برفی` : "هفتهٔ من با برفی"),
  },
  ps: {
    brand: "برفي",
    streakKicker: "نوې لاسته راوړنه",
    streakLabel: "پرله‌پسې ورځې",
    streakLine: (name: string) => (name ? `${name} هره ورځ له برفي سره زده کړه کوي` : "هره ورځ له برفي سره زده کړه کوم"),
    unitKicker: "برخه بشپړه شوه!",
    unitSub: (course: string, n: string) => `${course} · ${n} برخه`,
    unitLine: (name: string) => (name ? `${name} دا برخه بشپړه کړه` : "دا برخه مې بشپړه کړه"),
    tagline: "پروګرام‌لیکنه، انګلیسي، الماني او ترکي په خپله ژبه",
    adTitle: "د برفي اپ نصب کړه", adCta: "وړیا ډاونلوډ · اندروید", certApp: "د برفي اپ · اندروید",
    certTitle: "د کورس د بشپړولو سند",
    certGiven: "دا سند ورکول کېږي",
    certDid: (track: string) => `چې په برفي کې یې «${track}» کورس په بریالیتوب سره بشپړ کړ.`,
    certDate: "نېټه",
    certId: "د سند پېژند",
    certVerify: "آنلاین تایید: کوډ سکن کړئ", verifyTitle: "د یو سند تایید", verifySub: "د تایید پېژند د هر سند لاندې د QR کوډ تر څنګ دی.", verifyGo: "وګوره", verifyBad: "پېژند ۱۶ توري او شمېرې دي.",
    verifyLink: "د تایید لینک",
    share: "شریکول", save: "ساتل", pdf: "PDF", png: "انځور", close: "بندول",
    readyTitle: "ستا کارت چمتو دی!", readySub: "ملګرو ته وښیه چې څومره مخکې تللی یې.",
    certReady: "ستا سند چمتو دی!", certReadySub: "خپل نوم وګوره او سند ښکته کړه.",
    nameLabel: "په سند کې نوم",
    saved: "وساتل شو", failed: "ونه شو. بیا هڅه وکړه.", making: "جوړېږي…",
    cardsTitle: "د شریکولو کارتونه", certsTitle: "سندونه",
    noCerts: "له A2 څخه د پورته یوې بشپړې کچې، یا د پروګرامینګ د یو بشپړ کورس په پای ته رسولو سند ترلاسه کوې.",
    sampleBadge: "بېلګه", previewTitle: "ستا سند به داسې ښکاري", howTitle: "څنګه یې ترلاسه کړې",
    howSteps: ["له A2 څخه پورته یوه بشپړه کچه (A2، B1، B2، C1) یا د پروګرامینګ یو بشپړ کورس وټاکه.", "ټول فصلونه پای ته ورسوه او وروستۍ ازموینه بریالۍ کړه.", "۲ ملګري راوبله چې سند دې ستا په نوم خلاص شي."],
    nextCert: "ستا بل سند", unitsDone: (n: string, m: string) => `${m} فصلونو کې ${n} بشپړ`, finalLeft: "یوازې وروستۍ ازموینه پاتې ده!",
    streakChip: (n: string) => `${n} ورځې`, langEn: "English",
    recapKicker: "زما د اونۍ لنډیز", recapLessons: "درسونه", recapMinutes: "دقیقې زده کړه", recapAccuracy: "سموالی",
    recapGoal: "ورځې موخې ته ورسېدم", recapDays: "د زده‌کړې ورځې", recapTop: "تر ټولو ډېر:", recapLine: (name: string) => (name ? `د ${name} اونۍ له برفي سره` : "زما اونۍ له برفي سره"),
  },
  en: {
    brand: "Barfi",
    streakKicker: "New milestone",
    streakLabel: "day streak",
    streakLine: (name: string) => (name ? `${name} learns with Barfi every day` : "I learn with Barfi every day"),
    unitKicker: "Unit complete!",
    unitSub: (course: string, n: string) => `${course} · Unit ${n}`,
    unitLine: (name: string) => (name ? `${name} finished this unit` : "I finished this unit"),
    tagline: "Coding, English, German and Turkish in your own language",
    adTitle: "Get the Barfi app", adCta: "Free download · Android", certApp: "Barfi app · Android",
    certTitle: "Certificate of Completion",
    certGiven: "This certificate is proudly presented to",
    certDid: (track: string) => `for successfully completing ${track} on Barfi.`,
    certDate: "Date",
    certId: "Certificate ID",
    certVerify: "Verify online: scan the code", verifyTitle: "Verify a certificate", verifySub: "The verification ID is at the bottom of each certificate, next to the QR code.", verifyGo: "Verify", verifyBad: "The ID has 16 letters and numbers.",
    verifyLink: "Verification link",
    share: "Share", save: "Save", pdf: "PDF", png: "Image", close: "Close",
    readyTitle: "Your card is ready!", readySub: "Show your friends how far you've come.",
    certReady: "Your certificate is ready!", certReadySub: "Check your name, then download your certificate.",
    nameLabel: "Name on the certificate",
    saved: "Saved", failed: "That didn't work. Try again.", making: "Making it…",
    cardsTitle: "Share cards", certsTitle: "Certificates",
    noCerts: "Finish a whole level from A2 up, or a whole programming course, to earn a certificate.",
    sampleBadge: "Sample", previewTitle: "Your certificate will look like this", howTitle: "How to earn it",
    howSteps: ["Pick a whole level from A2 up (A2, B1, B2, C1) or a whole programming course.", "Finish every unit and pass the final exam.", "Invite 2 friends to unlock your certificate with your name."],
    nextCert: "Your next certificate", unitsDone: (n: string, m: string) => `${n} of ${m} units`, finalLeft: "Only the final exam is left!",
    streakChip: (n: string) => `${n} days`, langEn: "English",
    recapKicker: "My week in Barfi", recapLessons: "lessons", recapMinutes: "minutes learning", recapAccuracy: "accuracy",
    recapGoal: "days goal reached", recapDays: "days learning", recapTop: "Most practised:", recapLine: (name: string) => (name ? `${name}'s week with Barfi` : "My week with Barfi"),
  },
};
export type CardText = (typeof T)["en"];
export const CARD_TEXT: Record<CardLang, CardText> = T;
export const cardText = (lang: CardLang): CardText => T[lang] ?? T.fa;
