// The Super invite banner (3 friends with the Super link = one free month of Super Barfi for the INVITER; invited friends
// get the normal 200 gems, no Super) and locked certificates (2 invited friends unlock them), in Dari, Pashto and
// English. Pashto: to be checked by a native speaker.
import { useStore } from "../store";

export type PILang = "fa" | "ps" | "en";
const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

const T = {
  fa: {
    lang: "fa" as PILang,
    annKicker: "اعلان مهم", annNew: "تازه", later: "بعداً",
    signInCta: "وارد حسابت شو تا لینک سوپر خودت را بگیری",
    guestBody: "لینک دعوت سوپر برای حساب خودت ساخته می‌شود. اول وارد حسابت شو، بعد لینکت را کپی کن یا بفرست.",
    n: fa,
    kicker: "لینک دعوت سوپر",
    title: "۳ دوست را با لینک سوپر دعوت کن، خودت یک ماه سوپر برفی رایگان بگیر",
    body: "لینک دعوت سوپر خودت را بفرست. وقتی ۳ دوستت با همین لینک وارد شوند و اولین درسشان را تمام کنند، یک ماه سوپر برفی رایگان به تو داده می‌شود.",
    forYou: "جایزهٔ سوپر فقط برای توست (دعوت‌کننده). دوستانت مثل هر دعوت دیگر هر کدام ۲۰۰ الماس می‌گیرند.",
    note: "دعوت‌های عادی حساب نمی‌شوند؛ فقط لینک سوپر تو حساب می‌شود.",
    progress: (n: number, m: number) => `${fa(n)} از ${fa(m)} دوست با لینک سوپر`,
    pending: (n: number) => `${fa(n)} دوست دیگر آمده‌اند و هنوز باید اولین درسشان را تمام کنند.`,
    linkLabel: "لینک دعوت سوپر تو", copy: "کپی لینک سوپر", copied: "کپی شد", share: "اشتراک لینک سوپر",
    shareText: (code: string) => `برفی را نصب کن و با من مهندسی نرم‌افزار، انگلیسی، آلمانی و ترکی یاد بگیر! از این لینک دانلود کن، کد دعوتم خودش وارد می‌شود: ${code}\nبا اولین درست هر دوی ما ۲۰۰ الماس می‌گیریم.`,
    open: "دیدن لینک سوپر", close: "بستن",
    unlockedTitle: "سوپر برفی برایت باز شد!",
    unlockedBody: (d: string) => `۳ دوستت با لینک سوپر آمدند و اولین درسشان را تمام کردند. یک ماه سوپر برفی رایگانِ تو تا ${d} است.`,
    certCount: "دوستانی که با لینک سوپر می‌آیند، برای باز شدن گواهی‌نامه‌هایت هم حساب می‌شوند.",
    normalNote: "لینک عادی برای هر دوی شما ۲۰۰ الماس دارد و برای باز شدن گواهی‌نامه‌ها حساب می‌شود، ولی برای یک ماه سوپر رایگان حساب نمی‌شود. برای آن، لینک سوپر را بفرست.",
    certGate: (n: number, m: number) => `باز شدن گواهی‌نامه‌ها: ${fa(n)} از ${fa(m)} دوست دعوت شده`,
    lockedTitle: "گواهی‌نامه را گرفتی؛ هنوز قفل است",
    lockedBody: "برای باز شدن گواهی‌نامه‌هایت ۲ دوست را دعوت کن. دوستی حساب می‌شود که با لینک دعوت تو (عادی یا سوپر) وارد شود و اولین درسش را تمام کند.",
    lockedProgress: (n: number, m: number) => `${fa(n)} از ${fa(m)} دوست دعوت شده`,
    locked: "قفل", invite: "دوستانت را دعوت کن",
    guest: "وارد حسابت شو تا دوستانت را دعوت کنی و گواهی‌نامه‌هایت باز شود.",
    offline: "وقتی آنلاین شوی، تعداد دعوت‌هایت را بررسی می‌کنیم.",
  },
  ps: {
    lang: "ps" as PILang,
    annKicker: "مهم اعلان", annNew: "نوی", later: "وروسته",
    signInCta: "خپل حساب ته ننوځه چې د سوپر لینک دې واخلې",
    guestBody: "د سوپر بلنې لینک ستا د حساب لپاره جوړېږي. لومړی خپل حساب ته ننوځه، بیا خپل لینک کاپي یا شریک کړه.",
    n: fa,
    kicker: "د سوپر بلنې لینک",
    title: "۳ ملګري په سوپر لینک راوبله، ته یوه میاشت سوپر برفي وړیا واخله",
    body: "د سوپر بلنې لینک دې ولېږه. کله چې ۳ ملګري دې په همدې لینک راشي او خپل لومړی لوست پای ته ورسوي، تاته یوه میاشت سوپر برفي وړیا درکول کېږي.",
    forYou: "د سوپر جایزه یوازې ستا (بلونکي) لپاره ده. ستا ملګري د هرې بلنې په شان هر یو ۲۰۰ الماس اخلي.",
    note: "عادي بلنې نه حسابېږي؛ یوازې ستا د سوپر لینک حسابېږي.",
    progress: (n: number, m: number) => `${fa(m)} ملګرو کې ${fa(n)} په سوپر لینک`,
    pending: (n: number) => `${fa(n)} نور ملګري راغلي او لا باید لومړی لوست پای ته ورسوي.`,
    linkLabel: "ستا د سوپر بلنې لینک", copy: "سوپر لینک کاپي کړه", copied: "کاپي شو", share: "سوپر لینک شریک کړه",
    shareText: (code: string) => `برفي ولګوه او له ما سره د سافټویر انجینري، انګلیسي، الماني او ترکي زده کړه! له دې لینک څخه یې ښکته کړه؛ زما د بلنې کوډ به په خپله درته داخل شي: ${code}\nستا په لومړي لوست دواړه ۲۰۰ الماس اخلو.`,
    open: "سوپر لینک وګوره", close: "بندول",
    unlockedTitle: "سوپر برفي درته خلاص شو!",
    unlockedBody: (d: string) => `۳ ملګري دې په سوپر لینک راغلل او لومړی لوست یې پای ته ورساوه. ستا وړیا میاشت سوپر برفي تر ${d} پورې ده.`,
    certCount: "هغه ملګري چې په سوپر لینک راځي، ستا د سندونو د خلاصولو لپاره هم حسابېږي.",
    normalNote: "عادي لینک تاسو دواړو ته ۲۰۰ الماس درکوي او د سندونو د خلاصولو لپاره حسابېږي، خو د سوپر وړیا میاشت لپاره نه حسابېږي. د هغې لپاره د سوپر لینک ولېږه.",
    certGate: (n: number, m: number) => `د سندونو خلاصول: ${fa(m)} ملګرو کې ${fa(n)} رابلل شوي`,
    lockedTitle: "سند دې ترلاسه کړ؛ لا تړلی دی",
    lockedBody: "د خپلو سندونو د خلاصولو لپاره ۲ ملګري راوبله. هغه ملګری حسابېږي چې ستا د بلنې په لینک (عادي یا سوپر) راشي او لومړی لوست پای ته ورسوي.",
    lockedProgress: (n: number, m: number) => `${fa(m)} ملګرو کې ${fa(n)} رابلل شوي`,
    locked: "تړلی", invite: "خپل ملګري راوبله",
    guest: "خپل حساب ته ننوځه چې ملګري راوبلې او سندونه دې خلاص شي.",
    offline: "کله چې آنلاین شې، ستا د بلنو شمېر ګورو.",
  },
  en: {
    lang: "en" as PILang,
    annKicker: "Important announcement", annNew: "New", later: "Later",
    signInCta: "Sign in to get your Super link",
    guestBody: "Your Super invite link is made for your account. Sign in first, then copy or share your link.",
    n: (x: number | string) => String(x),
    kicker: "Super invite link",
    title: "Invite 3 friends with your Super link and get Super Barfi free for one month",
    body: "Share your Super invite link. When 3 friends join with it and finish their first lesson, you get one month of Super Barfi for free.",
    forYou: "The Super month is for you, the inviter. Your friends get 200 gems each, like with every invite.",
    note: "Normal invites don't count. Only your Super link counts.",
    progress: (n: number, m: number) => `${n} of ${m} friends joined with your Super link`,
    pending: (n: number) => `${n} more joined and still need to finish their first lesson.`,
    linkLabel: "Your Super invite link", copy: "Copy Super link", copied: "Copied", share: "Share Super link",
    shareText: (code: string) => `Install Barfi and learn coding, English, German and Turkish with me! Download it from this link and my invite code is added for you: ${code}\nWe both get 200 gems after your first lesson.`,
    open: "See my Super link", close: "Close",
    unlockedTitle: "Super Barfi unlocked!",
    unlockedBody: (d: string) => `3 friends joined with your Super link and finished their first lesson. Your free month of Super Barfi runs until ${d}.`,
    certCount: "Friends who join with your Super link also count toward unlocking your certificates.",
    normalNote: "Your normal link gives you and your friend 200 gems each and counts toward unlocking certificates, but it doesn't count toward the free Super month. For that, send your Super link.",
    certGate: (n: number, m: number) => `Certificate unlock: ${n} of ${m} friends invited`,
    lockedTitle: "Certificate earned, still locked",
    lockedBody: "Invite 2 friends to unlock your certificates. A friend counts when they join with your invite link (normal or Super) and finish their first lesson.",
    lockedProgress: (n: number, m: number) => `${n} of ${m} friends invited`,
    locked: "Locked", invite: "Invite friends",
    guest: "Sign in to invite friends and unlock your certificates.",
    offline: "We'll check your invites when you're online.",
  },
};
export type SuperInviteText = (typeof T)["en"];
export const PRO_INVITE_TEXT: Record<PILang, SuperInviteText> = T;
export const superInviteTextFor = (lang: string | null | undefined): SuperInviteText => T[(lang as PILang) in T ? (lang as PILang) : "fa"];
export function usePIT(): SuperInviteText { return superInviteTextFor(useStore((s) => s.language)); }

/** A day as the learner reads it: the Afghan solar calendar in Dari and Pashto. */
export function longDay(ms: number, lang: string | null | undefined): string {
  const loc = lang === "en" ? "en-GB" : lang === "ps" ? "ps-AF" : "fa-AF";
  try { return new Intl.DateTimeFormat(loc, { year: "numeric", month: "long", day: "numeric" }).format(new Date(ms)); } catch { return new Date(ms).toISOString().slice(0, 10); }
}
