// Strings for the German-only parts of the app (the Turkish course's own come from i18n/turkish, same shape): the German voice prompt, der/die/das colours, the umlaut keys and the
// Goethe practice exams. Dari first, then Pashto (English only as the code's fallback). The Pashto lines await a
// native speaker's check, like the rest of the German course.
import { useStore } from "../store";
import { TURKISH } from "./turkish";

export interface GermanStrings {
  voiceTitle: string; voiceWhy: string; voiceAndroid: string; voiceWeb: string; voiceWebSteps: readonly string[];
  voiceInstall: string; voiceLater: string; voiceOk: string; voiceReady: string; voiceNoBundle: string;
  legendTitle: string; legend: Record<"m" | "f" | "n" | "pl", string>; markLabel: Record<"m" | "f" | "n" | "pl", string>;
  umlautKeys: string; insertKey(k: string): string; shiftKeys: string;
  goetheTitle: string; goetheSub: string; goetheNotOfficial: string; goetheLevel(level: string): string;
  goetheMeta(questions: string, minutes: string): string; goethePassed: string; goetheRecommended(level: string): string;
  goetheIntro(level: string): string; goethePassMark(p: string): string; goetheStart: string;
  parts: Record<"lesen" | "hoeren" | "schreiben", readonly [string, string]>; partOf(n: string, of: string): string;
  timeLeft: string; timeUp: string; goetheResultPass(level: string): string; goetheResultFail(p: string): string;
}

const GERMAN: Record<"fa" | "ps" | "en", GermanStrings> = {
  fa: {
    voiceTitle: "صدای آلمانی لازم است",
    voiceWhy: "برفی کلمه‌ها و جمله‌های آلمانی را با صدای خود دستگاهت بلند می‌خواند. روی این دستگاه هنوز صدای آلمانی (Deutsch) نصب نیست، برای همین تلفظ را نمی‌شنوی.",
    voiceAndroid: "«نصب» را بزن، در صفحه‌ای که باز می‌شود «Deutsch (Deutschland)» را پیدا کن و دانلود کن. یک بار کافی است و بعد بدون اینترنت هم کار می‌کند.",
    voiceWeb: "صدای آلمانی را در تنظیمات دستگاه یا مرورگرت اضافه کن و برنامه را دوباره باز کن:",
    voiceWebSteps: [
      "اندروید: Settings › Text-to-speech › Install voice data › Deutsch",
      "آیفون و آیپد: Settings › Accessibility › Spoken Content › Voices › Deutsch",
      "ویندوز: Settings › Time & language › Speech › Add voices › Deutsch",
      "مک: System Settings › Accessibility › Spoken Content › System voice › Manage voices › Deutsch",
    ],
    voiceInstall: "نصب",
    voiceLater: "بعداً",
    voiceOk: "فهمیدم",
    voiceReady: "صدای آلمانی آماده است!",
    voiceNoBundle: "صدای آلمانی بخشی از خود دستگاه است و برفی آن را همراه خود ندارد.",
    legendTitle: "رنگ حرف تعریف",
    legend: { m: "der آبی", f: "die سرخ", n: "das سبز", pl: "جمع: die سرخ" },
    markLabel: { m: "مذکر، der", f: "مؤنث، die", n: "خنثی، das", pl: "جمع، die" },
    umlautKeys: "حرف‌های ویژهٔ آلمانی",
    insertKey: (k) => `نوشتن ${k}`,
    shiftKeys: "حرف بزرگ",
    goetheTitle: "امتحان آزمایشی گوته",
    goetheSub: "برای آمادگی امتحان Goethe-Zertifikat: خواندن، شنیدن و نوشتن، با وقت معین.",
    goetheNotOfficial: "این امتحان رسمی نیست و گواهی‌نامهٔ رسمی نمی‌دهد؛ فقط تمرین برای Goethe-Zertifikat است.",
    goetheLevel: (l) => `امتحان آزمایشی ${l}`,
    goetheMeta: (q, m) => `${q} پرسش · ${m} دقیقه`,
    goethePassed: "قبول شدی",
    goetheRecommended: (l) => `بهتر است بعد از تمام کردن ${l}`,
    goetheIntro: (l) => `امتحان آزمایشی ${l} مثل Goethe-Zertifikat سه بخش دارد: Lesen (خواندن)، Hören (شنیدن) و Schreiben (نوشتن).`,
    goethePassMark: (p) => `برای قبولی ${p}٪ لازم است، مثل امتحان گوته. وقت که تمام شود، پرسش‌های بی‌جواب غلط حساب می‌شوند.`,
    goetheStart: "شروع امتحان",
    parts: { lesen: ["Lesen", "خواندن"], hoeren: ["Hören", "شنیدن"], schreiben: ["Schreiben", "نوشتن"] },
    partOf: (n, of) => `بخش ${n} از ${of}`,
    timeLeft: "وقت باقی‌مانده",
    timeUp: "وقت تمام شد!",
    goetheResultPass: (l) => `امتحان آزمایشی ${l} را قبول شدی!`,
    goetheResultFail: (p) => `برای قبولی ${p}٪ لازم بود. دوباره تمرین کن و باز امتحان بده.`,
  },
  ps: {
    voiceTitle: "الماني غږ ته اړتیا ده",
    voiceWhy: "برفي الماني کلمې او جملې ستا د وسیلې په خپل غږ لوستې. په دې وسیله لا الماني غږ (Deutsch) نه دی نصب، ځکه تلفظ نه اورې.",
    voiceAndroid: "پر «نصب» ټک وکړه، په پرانیستې پاڼه کې «Deutsch (Deutschland)» ومومه او ډاونلوډ یې کړه. یو ځل بس دی او بیا بې انټرنېټه هم کار کوي.",
    voiceWeb: "الماني غږ د خپلې وسیلې یا براوزر په تنظیماتو کې ور زیات کړه او برنامه بیا پرانیزه:",
    voiceWebSteps: [
      "اندروید: Settings › Text-to-speech › Install voice data › Deutsch",
      "آیفون او آیپیډ: Settings › Accessibility › Spoken Content › Voices › Deutsch",
      "وینډوز: Settings › Time & language › Speech › Add voices › Deutsch",
      "مک: System Settings › Accessibility › Spoken Content › System voice › Manage voices › Deutsch",
    ],
    voiceInstall: "نصب",
    voiceLater: "وروسته",
    voiceOk: "پوه شوم",
    voiceReady: "الماني غږ چمتو دی!",
    voiceNoBundle: "الماني غږ د وسیلې خپله برخه ده او برفي یې له ځان سره نه لري.",
    legendTitle: "د آرټیکل رنګ",
    legend: { m: "der آبي", f: "die سور", n: "das زرغون", pl: "جمع: die سور" },
    markLabel: { m: "مذکر، der", f: "مؤنث، die", n: "خنثی، das", pl: "جمع، die" },
    umlautKeys: "ځانګړي الماني توري",
    insertKey: (k) => `${k} ولیکه`,
    shiftKeys: "لوی توری",
    goetheTitle: "د ګوته ازمایښتي ازموینه",
    goetheSub: "د Goethe-Zertifikat ازموینې د چمتووالي لپاره: لوستل، اورېدل او لیکل، له ټاکلي وخت سره.",
    goetheNotOfficial: "دا رسمي ازموینه نه ده او رسمي سند نه ورکوي؛ یوازې د Goethe-Zertifikat لپاره تمرین دی.",
    goetheLevel: (l) => `ازمایښتي ازموینه ${l}`,
    goetheMeta: (q, m) => `${q} پوښتنې · ${m} دقیقې`,
    goethePassed: "بریالی شوې",
    goetheRecommended: (l) => `ښه به وي چې ${l} پای ته ورسوې`,
    goetheIntro: (l) => `د ${l} ازمایښتي ازموینه د Goethe-Zertifikat په څېر درې برخې لري: Lesen (لوستل)، Hören (اورېدل) او Schreiben (لیکل).`,
    goethePassMark: (p) => `د بریا لپاره ${p}٪ ته اړتیا ده، لکه د ګوته ازموینه. چې وخت پای ته ورسېږي، بې ځوابه پوښتنې غلطې شمېرل کېږي.`,
    goetheStart: "ازموینه پیل کړه",
    parts: { lesen: ["Lesen", "لوستل"], hoeren: ["Hören", "اورېدل"], schreiben: ["Schreiben", "لیکل"] },
    partOf: (n, of) => `${of} برخو کې ${n}مه برخه`,
    timeLeft: "پاتې وخت",
    timeUp: "وخت پای ته ورسېد!",
    goetheResultPass: (l) => `د ${l} ازمایښتي ازموینه دې بریالۍ کړه!`,
    goetheResultFail: (p) => `د بریا لپاره ${p}٪ ته اړتیا وه. بیا تمرین وکړه او بیا ازموینه ورکړه.`,
  },
  en: {
    voiceTitle: "A German voice is needed",
    voiceWhy: "Barfi reads German words and sentences with your device's own voice. This device has no German (Deutsch) voice yet, so you can't hear the pronunciation.",
    voiceAndroid: "Tap Install, find «Deutsch (Deutschland)» on the screen that opens and download it. Once is enough, and then it works offline too.",
    voiceWeb: "Add a German voice in your device or browser settings, then open the app again:",
    voiceWebSteps: [
      "Android: Settings › Text-to-speech › Install voice data › Deutsch",
      "iPhone and iPad: Settings › Accessibility › Spoken Content › Voices › Deutsch",
      "Windows: Settings › Time & language › Speech › Add voices › Deutsch",
      "Mac: System Settings › Accessibility › Spoken Content › System voice › Manage voices › Deutsch",
    ],
    voiceInstall: "Install", voiceLater: "Later", voiceOk: "Got it", voiceReady: "The German voice is ready!",
    voiceNoBundle: "The German voice is part of the device; Barfi does not carry one itself.",
    legendTitle: "Article colours",
    legend: { m: "der blue", f: "die red", n: "das green", pl: "plural: die red" },
    markLabel: { m: "masculine, der", f: "feminine, die", n: "neuter, das", pl: "plural, die" },
    umlautKeys: "German letters", insertKey: (k) => `Type ${k}`, shiftKeys: "Capital letters",
    goetheTitle: "Goethe practice exams",
    goetheSub: "Practice for the Goethe-Zertifikat: reading, listening and writing, against the clock.",
    goetheNotOfficial: "Not an official exam and no official certificate: practice for the Goethe-Zertifikat only.",
    goetheLevel: (l) => `Practice exam ${l}`, goetheMeta: (q, m) => `${q} questions · ${m} min`, goethePassed: "Passed",
    goetheRecommended: (l) => `Best after finishing ${l}`,
    goetheIntro: (l) => `The ${l} practice exam has three parts like the Goethe-Zertifikat: Lesen (reading), Hören (listening) and Schreiben (writing).`,
    goethePassMark: (p) => `You need ${p}% to pass, as in the Goethe exam. When time runs out, unanswered questions count as wrong.`,
    goetheStart: "Start the exam",
    parts: { lesen: ["Lesen", "Reading"], hoeren: ["Hören", "Listening"], schreiben: ["Schreiben", "Writing"] },
    partOf: (n, of) => `Part ${n} of ${of}`, timeLeft: "Time left", timeUp: "Time's up!",
    goetheResultPass: (l) => `You passed the ${l} practice exam!`, goetheResultFail: (p) => `You needed ${p}% to pass. Practise and try again.`,
  },
};

export const germanStrings = (lang: string | null | undefined): GermanStrings => GERMAN[(lang ?? "fa") as "fa"] ?? GERMAN.fa;
/** The strings of the course's own parts: Turkish for the Turkish course (its voice, letter keys and TYS practice exams;
 * the der/die/das words stay German and are never shown there), German for every other course. */
export function courseStrings(lang: string | null | undefined, course: string | null | undefined): GermanStrings {
  const de = germanStrings(lang);
  if (course !== "tr") return de;
  return { ...de, ...(TURKISH[(lang ?? "fa") as "fa"] ?? TURKISH.fa) };
}
/** The strings for the language course being taken (German or Turkish; see courseStrings). */
export function useDe(): GermanStrings { return courseStrings(useStore((s) => s.language), useStore((s) => s.course)); }
export { GERMAN };
