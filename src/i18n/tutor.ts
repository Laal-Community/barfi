// Text for Barfi's voice tutor (Super Barfi tab). Dari (fa) and Pashto (ps), both right-to-left.
// ps: every Pashto string in this file is new (Dec 2026) and needs a native-speaker review.
import type { Lang } from "../content/schema";

export interface TutorText {
  superTitle: string; superSub: string;
  tutorTitle: string; tutorPitch: string; minutes5: string;
  levelQ: string; levels: { beginner: string; intermediate: string; advanced: string };
  start: string; resume: string; starting: string;
  privacy: string; privacyWeb: string; privacyAndroid: string; keepTranscript: string;
  history: string; noHistory: string; scoreN(n: string): string;
  teacherSoon: string;
  // session
  timeLeft: string; endSession: string; endConfirm: string; wrapUp: string;
  states: { speaking: string; ready: string; listening: string; thinking: string; starting: string; ending: string };
  micOn: string; tapToTalk: string; stop: string; mute: string; unmute: string; replay: string; keyboard: string;
  typeHere: string; send: string; explainFa: string; explainPs: string; transcript: string; hideTranscript: string;
  you: string; barfi: string; heard: string; speed: string; slower: string; faster: string; handsFree: string;
  noStt: string; micDenied: string; micDeniedAndroid: string; heardNothing: string; sttNetwork: string; sttBusy: string;
  noVoice: string; interrupted: string; otherTab: string;
  problems: { unconfigured: string; unavailable: string; offline: string; busy: string; "rate-limited": string; "session-over": string; error: string };
  retry: string; back: string;
  correction: string; youSaid: string; better: string;
  /** Shown under a big mistake Barfi corrected out loud: the learner is invited to say it again. */
  sayAgain: string;
  // review
  reviewTitle: string; reviewWriting: string; wentWell: string; mistakes: string; newWords: string; pronunciation: string;
  summary: string; nextPractice: string; score: string; newSession: string; done: string; suggestedLevel(l: string): string;
  localReview: string; noMistakes: string; pronNote: string; endedEarly: string; endedInterrupted: string; savedLocal: string; savedCloud: string;
  // Super Barfi tabs and Text Barfi (Dec 2026)
  tabCall: string; tabText: string; tabsLabel: string;
  chatHello: string; chatPlaceholder: string; chatSend: string; chatClear: string; chatClearConfirm: string;
  chatLangLabel: string; chatLangs: { fa: string; ps: string; en: string }; chatThinking: string; chatSaved: string;
  chatTooLong(n: string): string; chatRetry: string;
}

const fa: TutorText = {
  superTitle: "سوپر برفی", superSub: "با برفی انگلیسی گپ بزن، با صدای خودت.",
  tutorTitle: "استاد صوتی برفی", tutorPitch: "گفتگوی واقعی به انگلیسی. برفی گوش می‌دهد، جواب می‌دهد و اشتباه‌هایت را با مهربانی درست می‌کند.", minutes5: "۵ دقیقه",
  levelQ: "سطح انگلیسی‌ات", levels: { beginner: "مبتدی", intermediate: "متوسط", advanced: "پیشرفته" },
  start: "شروع گفتگو", resume: "ادامهٔ گفتگو", starting: "برفی آماده می‌شود…",
  privacy: "صدای تو ضبط یا نگهداری نمی‌شود. میکروفون فقط وقتی روشن است که دکمهٔ میکروفون سرخ باشد.",
  privacyWeb: "در مرورگر، تشخیص گفتار را خود مرورگر انجام می‌دهد (در کروم صدا برای تبدیل به متن به گوگل فرستاده می‌شود).",
  privacyAndroid: "در اپ، تشخیص گفتار را سرویس گفتار گوشی (معمولاً گوگل) انجام می‌دهد.",
  keepTranscript: "متن گفتگو را در حسابم نگه دار",
  history: "جلسه‌های قبلی", noHistory: "هنوز جلسه‌ای نداشته‌ای.", scoreN: (n) => `امتیاز ${n}`,
  teacherSoon: "استاد نوشتاری برفی به‌زودی می‌آید.",
  timeLeft: "زمان باقی‌مانده", endSession: "پایان جلسه", endConfirm: "جلسه را تمام می‌کنی؟", wrapUp: "کمتر از یک دقیقه مانده",
  states: { speaking: "برفی صحبت می‌کند", ready: "نوبت توست", listening: "گوش می‌دهم…", thinking: "برفی فکر می‌کند…", starting: "آماده می‌شود…", ending: "جلسه تمام شد" },
  micOn: "میکروفون روشن است", tapToTalk: "بزن و صحبت کن", stop: "بس کن", mute: "بی‌صدا", unmute: "با صدا", replay: "دوباره بگو", keyboard: "نوشتن",
  typeHere: "به انگلیسی بنویس…", send: "فرستادن", explainFa: "به دری توضیح بده", explainPs: "به پښتو توضیح بده", transcript: "متن گفتگو", hideTranscript: "پنهان کردن متن",
  you: "تو", barfi: "برفی", heard: "شنیدم", speed: "سرعت صدا", slower: "آهسته‌تر", faster: "تندتر", handsFree: "بعد از برفی خودکار گوش بده",
  noStt: "این مرورگر تشخیص گفتار ندارد. می‌توانی بنویسی (کروم، اج یا سافاری گفتار را می‌شناسند).",
  micDenied: "اجازهٔ میکروفون داده نشد. از تنظیمات مرورگر اجازه بده یا بنویس.",
  micDeniedAndroid: "اجازهٔ میکروفون داده نشد. از تنظیمات گوشی › اپ‌ها › برفی › اجازه‌ها اجازه بده یا بنویس.",
  heardNothing: "چیزی نشنیدم. دوباره امتحان کن.", sttNetwork: "تشخیص گفتار به انترنت نیاز دارد. دوباره امتحان کن یا بنویس.", sttBusy: "میکروفون مشغول است. کمی بعد دوباره امتحان کن.",
  noVoice: "این دستگاه صدای انگلیسی ندارد؛ جمله‌های برفی را بخوان.", interrupted: "گفتگو متوقف شد. هر وقت آماده بودی ادامه بده.",
  otherTab: "یک جلسه در صفحهٔ دیگری باز است.",
  problems: {
    unconfigured: "استاد صوتی هنوز روی سرور فعال نشده است.", unavailable: "به استاد صوتی وصل نشدیم. کمی بعد دوباره امتحان کن.",
    offline: "انترنت وصل نیست. وصل شو و دوباره امتحان کن.", busy: "برفی الان خیلی مصروف است. چند لحظه بعد دوباره امتحان کن.",
    "rate-limited": "امروز جلسه‌های زیادی داشتی. کمی بعد دوباره بیا.", "session-over": "زمان جلسه تمام شده است.", error: "چیزی درست کار نکرد. دوباره امتحان کن.",
  },
  retry: "دوباره", back: "برگشت",
  correction: "اصلاح", youSaid: "گفتی", better: "بهتر است", sayAgain: "یک بار دیگر بگو",
  reviewTitle: "جلسه تمام شد!", reviewWriting: "برفی خلاصهٔ جلسه را می‌نویسد…", wentWell: "چه خوب بود", mistakes: "اشتباه‌ها و درستش", newWords: "واژه‌های تازه", pronunciation: "تلفظ",
  summary: "خلاصه", nextPractice: "تمرین بعدی", score: "امتیاز", newSession: "جلسهٔ تازه", done: "تمام", suggestedLevel: (l) => `سطح پیشنهادی بعدی: ${l}`,
  localReview: "خلاصهٔ کامل ساخته نشد؛ این خلاصه از اصلاح‌های همین جلسه است.", noMistakes: "اشتباه مهمی نبود. آفرین!",
  pronNote: "نکته‌های تلفظ از روی متنی است که شنیده شد، نه تحلیل صدا.", endedEarly: "جلسه را زودتر تمام کردی.", endedInterrupted: "جلسه نیمه‌کاره ماند و وقتش تمام شد.",
  savedLocal: "در همین دستگاه ذخیره شد.", savedCloud: "در حسابت ذخیره شد.",
  tabCall: "تماس با برفی", tabText: "پیام به برفی", tabsLabel: "سوپر برفی",
  chatHello: "سلام! من برفی هستم. هر سوالی داری بنویس؛ دربارهٔ زبان، درس‌ها یا هر چیز دیگر.",
  chatPlaceholder: "سوالت را بنویس…", chatSend: "فرستادن", chatClear: "پاک کردن گفتگو", chatClearConfirm: "همهٔ پیام‌ها از این دستگاه پاک شود؟",
  chatLangLabel: "زبان جواب", chatLangs: { fa: "دری", ps: "پښتو", en: "English" }, chatThinking: "برفی می‌نویسد…",
  chatSaved: "این گفتگو فقط در همین دستگاه می‌ماند و جای دیگری ذخیره نمی‌شود.",
  chatTooLong: (n) => `پیامت خیلی طولانی است. حداکثر ${n} حرف بنویس.`, chatRetry: "دوباره بفرست",
};

// ps: needs native review (all strings below)
const ps: TutorText = {
  superTitle: "سوپر برفي", superSub: "له برفي سره په خپل غږ انګلیسي خبرې وکړه.",
  tutorTitle: "د برفي غږیز ښوونکی", tutorPitch: "ریښتینې انګلیسي خبرې. برفي اوري، ځواب درکوي او ستا تېروتنې په مهربانۍ سموي.", minutes5: "۵ دقیقې",
  levelQ: "ستا د انګلیسي کچه", levels: { beginner: "پیل کوونکی", intermediate: "منځنی", advanced: "پرمختللی" },
  start: "خبرې پیل کړه", resume: "خبرې روانې کړه", starting: "برفي چمتو کېږي…",
  privacy: "ستا غږ نه ثبتېږي او نه ساتل کېږي. مایکروفون یوازې هغه وخت روښانه وي چې د مایکروفون تڼۍ سره وي.",
  privacyWeb: "په براوزر کې د خبرو پېژندنه پخپله براوزر کوي (په کروم کې غږ متن ته د اړولو لپاره ګوګل ته لېږل کېږي).",
  privacyAndroid: "په اپ کې د خبرو پېژندنه د تلیفون د غږ خدمت (معمولاً ګوګل) کوي.",
  keepTranscript: "د خبرو متن مې په حساب کې وساته",
  history: "پخواني ناستې", noHistory: "تر اوسه دې کومه ناسته نه ده کړې.", scoreN: (n) => `نمره ${n}`,
  teacherSoon: "د برفي لیکلی ښوونکی ژر راځي.",
  timeLeft: "پاتې وخت", endSession: "ناسته پای ته ورسوه", endConfirm: "ناسته پای ته رسوې؟", wrapUp: "له یوې دقیقې کم پاتې دي",
  states: { speaking: "برفي خبرې کوي", ready: "ستا وار دی", listening: "اورم…", thinking: "برفي فکر کوي…", starting: "چمتو کېږي…", ending: "ناسته پای ته ورسېده" },
  micOn: "مایکروفون روښانه دی", tapToTalk: "ووهه او خبرې وکړه", stop: "بس", mute: "بې غږه", unmute: "غږ", replay: "بیا یې ووایه", keyboard: "لیکل",
  typeHere: "په انګلیسي ولیکه…", send: "ولېږه", explainFa: "په دري یې تشریح کړه", explainPs: "په پښتو یې تشریح کړه", transcript: "د خبرو متن", hideTranscript: "متن پټ کړه",
  you: "ته", barfi: "برفي", heard: "ومې اورېدل", speed: "د غږ چټکتیا", slower: "ورو", faster: "چټک", handsFree: "د برفي وروسته پخپله واوره",
  noStt: "دا براوزر د خبرو پېژندنه نه لري. لیکلی شې (کروم، اېج یا سفاري خبرې پېژني).",
  micDenied: "د مایکروفون اجازه ورنه کړل شوه. د براوزر له تنظیماتو اجازه ورکړه یا ولیکه.",
  micDeniedAndroid: "د مایکروفون اجازه ورنه کړل شوه. د تلیفون تنظیمات › اپونه › برفي › اجازې کې یې ورکړه یا ولیکه.",
  heardNothing: "څه مې وانه ورېدل. بیا هڅه وکړه.", sttNetwork: "د خبرو پېژندنې ته انټرنېټ پکار دی. بیا هڅه وکړه یا ولیکه.", sttBusy: "مایکروفون بوخت دی. لږ وروسته بیا هڅه وکړه.",
  noVoice: "دا وسیله انګلیسي غږ نه لري؛ د برفي جملې ولوله.", interrupted: "خبرې ودرېدې. هر کله چې چمتو وې، دوام ورکړه.",
  otherTab: "یوه ناسته په بله پاڼه کې خلاصه ده.",
  problems: {
    unconfigured: "غږیز ښوونکی لا په سرور کې نه دی فعال شوی.", unavailable: "غږیز ښوونکي ته ونه نښلېدو. لږ وروسته بیا هڅه وکړه.",
    offline: "انټرنېټ نه دی وصل. وصل شه او بیا هڅه وکړه.", busy: "برفي اوس ډېر بوخت دی. څو شېبې وروسته بیا هڅه وکړه.",
    "rate-limited": "نن دې ډېرې ناستې وکړې. لږ وروسته بیا راشه.", "session-over": "د ناستې وخت پای ته رسېدلی.", error: "یو څه سم کار ونه کړ. بیا هڅه وکړه.",
  },
  retry: "بیا", back: "شاته",
  correction: "سمون", youSaid: "دې وویل", better: "ښه یې دا دی", sayAgain: "یو ځل بیا یې ووایه",
  reviewTitle: "ناسته پای ته ورسېده!", reviewWriting: "برفي د ناستې لنډیز لیکي…", wentWell: "څه ښه وو", mistakes: "تېروتنې او سمون یې", newWords: "نوې کلمې", pronunciation: "تلفظ",
  summary: "لنډیز", nextPractice: "بل تمرین", score: "نمره", newSession: "نوې ناسته", done: "پای", suggestedLevel: (l) => `راتلونکې وړاندیز شوې کچه: ${l}`,
  localReview: "بشپړ لنډیز جوړ نه شو؛ دا لنډیز د همدې ناستې له سمونونو دی.", noMistakes: "کومه مهمه تېروتنه نه وه. شاباس!",
  pronNote: "د تلفظ یادښتونه د اورېدل شوي متن پر بنسټ دي، نه د غږ تحلیل.", endedEarly: "ناسته دې وخته پای ته ورسوله.", endedInterrupted: "ناسته نیمګړې پاتې شوه او وخت یې پای ته ورسېد.",
  savedLocal: "په همدې وسیله کې خوندي شوه.", savedCloud: "ستا په حساب کې خوندي شوه.",
  tabCall: "برفي ته زنګ", tabText: "برفي ته پیغام", tabsLabel: "سوپر برفي",
  chatHello: "سلام! زه برفي یم. هره پوښتنه چې لرې ولیکه؛ د ژبې، درسونو یا بل هر څه په اړه.",
  chatPlaceholder: "خپله پوښتنه ولیکه…", chatSend: "ولېږه", chatClear: "خبرې پاکې کړه", chatClearConfirm: "ټول پیغامونه له دې وسیلې پاک شي؟",
  chatLangLabel: "د ځواب ژبه", chatLangs: { fa: "دری", ps: "پښتو", en: "English" }, chatThinking: "برفي لیکي…",
  chatSaved: "دا خبرې یوازې په همدې وسیله کې پاتې کېږي او بل چېرې نه خوندي کېږي.",
  chatTooLong: (n) => `ستا پیغام ډېر اوږد دی. تر ${n} تورو پورې ولیکه.`, chatRetry: "بیا یې ولېږه",
};

/** The chat box's sample text in the language Barfi answers in (follows the "answer language" choice, not the app's language). */
export const CHAT_PLACEHOLDER: Record<"fa" | "ps" | "en", string> = {
  fa: "سوالت را بنویس…",
  ps: "خپله پوښتنه ولیکه…",
  en: "Type your question…",
};

export const TUTOR: Record<Lang, TutorText> = { fa, ps } as Record<Lang, TutorText>;
