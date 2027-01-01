// Strings for Barfi Super (سوپر برفی): the Buy Super page, the tutor's free-plan limits and upsell, the energy upsell
// and the admin's Super Barfi tab, in Dari (fa), Pashto (ps) and English (en). fa/ps read right to left.
// ps: EVERY Pashto string in this file is new (Dec 2026) and needs a native-speaker review.
// Barfi is always برفی / برفي, never بارفی. No other language-learning app is ever named.
// Owner rule (Dec 27 2026): Super is SHOWN as unlimited messages and "more call time" with no numbers. The server's
// real Super limits (api/_lib/tutor/plans.ts, public.tutor_quota) are unchanged; past them Super sees only superBusy.
import { useStore } from "../store";

export type SuperLang = "fa" | "ps" | "en";

export interface SuperText {
  name: string; title: string; sub: string; benefitsTitle: string; benefits: string[];
  freeTitle: string; free: string[];
  price(n: string): string; priceTodo: string;
  /** Premium price block: currency word and period ("۹۹" big, then these). */
  currency: string; period: string; cta: string; ribbon: string; perDay(n: string): string;
  missionTitle: string; missionBody: string; mission: string[]; thanks: string;
  active(d: string): string; activeNoEnd: string;
  howTitle: string; hesabpay: string; comingSoon: string;
  creditTitle: string; creditBody: string; warning: string; whatsapp: string; copy: string; copied: string; yourAccount(e: string): string;
  /** Decluttered buy page (Jan 2027): Afghanistan-only note, 3 buying steps, folded comparison and code, one-line mission. */
  afOnly: string; steps: string[]; missionShort: string; hesabpaySoon: string; codeAsk: string; compareOpen: string;
  iranTitle: string; iranBody: string; iranWhatsapp: string; supportTitle: string; supportBody: string;
  /** Iran / Afghanistan switch at the top of the Buy Super page, and the Iran (card to card, toman) block. */
  region: string; regionAf: string; regionIr: string; irCurrency: string; irOld: string; irSpecial: string;
  cardTitle: string; cardBody: string; cardBank: string; cardHolder: string; copyCard: string; receipt: string;
  /** Super-only perks (lib/superPerks.ts): the lock sheet, the Super chip, taking a Super look, the jump quota. */
  /** Practice: the mistakes card for the free plan (grey, Super and Plus only). */
  perksOnly: string;
  lockMistakesTitle: string; lockMistakesBody: string; lockJumpTitle: string; lockJumpBody: string; lockCta: string; lockLater: string;
  superOnly: string; claim: string; jumpWeekly: string;
  back: string; open: string; openSub: string;
  // tutor
  getSuper: string; callLimitTitle: string; callLimitBody: string; chatLimitTitle: string; chatLimitBody: string;
  callsLeft(n: string): string; msgsLeft(n: string): string; superBusy: string; signIn: string; minutes(n: string): string;
  freeAgain(t: string): string; goodbye: string;
  /** Barfi Plus's tutor limits (shown, unlike Super's). */
  plusCallLimitTitle: string; plusCallLimitBody: string; plusChatLimitTitle: string; plusChatLimitBody: string;
  plusCallsLeft(n: string): string; plusMsgsLeft(n: string): string;
  // energy
  energyUpsell: string;
  // admin
  admin: {
    tab: string; analytics: string; list: string; search: string; all: string; gift: string; paid: string; active: string; expired: string;
    kind: string; chooseKind: string; email: string; amount: string; note: string; add: string; added: string;
    duration: string; durationNeeded: string; units: { days: string; weeks: string; months: string }; endsPreview(d: string): string;
    expire: string; remove: string; confirmRemove(e: string): string; confirmExpire(e: string): string; noEnd: string; endsOn(d: string): string;
    sourceApp: string; noAccount: string; addedBy(e: string): string; amountAfn(n: string): string;
    activeGift: string; activePaid: string; expiredGift: string; expiredPaid: string; perMonth: string;
    missing: string; empty: string; none: string; failed: string; invalidEmail: string;
  };
}

const fa: SuperText = {
  afOnly: "🇦🇫 فعلاً فقط برای افغانستان",
  steps: ["اول در واتس‌اپ پیام بده. پیام آماده است: پلن، ایمیل حسابت و قیمت.", "کریدت موبایل را به این شماره بفرست (همان مقداری که در واتس‌اپ می‌گوییم):", "بعد از رسیدن کریدت، پلنت برای حسابت فعال می‌شود."],
  missionShort: "پول تو صرف درس‌های تازه و ابزارهای آموزشی بهتر برای افغانستان می‌شود. 💙", hesabpaySoon: "پرداخت با حساب‌پی (HesabPay) به‌زودی.",
  codeAsk: "کد تخفیف داری؟", compareOpen: "مقایسهٔ رایگان، پلاس و سوپر",
  name: "سوپر برفی", title: "سوپر برفی", sub: "وقت بیشتر با برفی و انرژی بی‌پایان.",
  benefitsTitle: "با سوپر برفی", benefits: ["انرژی بی‌پایان برای درس‌ها", "وقت بیشتر برای تماس با برفی", "پیام به برفی: بی‌نهایت پیام", "مرور اشتباه‌هایت در تمرین", "امتحان پرش بی‌نهایت", "شال، قاب و رنگ ویژهٔ سوپر", "نشان تأیید آبی کنار نامت", "دو سپر روز پیاپی با هر بار فعال شدن", "بدون تبلیغات"],
  freeTitle: "برنامهٔ رایگان", free: ["روزی ۱ تماس ۲ دقیقه‌ای", "روزی ۵ پیام", "انرژی در ۱۸ ساعت دوباره پر می‌شود", "امتحان پرش: هفته‌ای ۱ بار"],
  price: (n) => `۳۰ روزه ${n} افغانی`, priceTodo: "",
  currency: "افغانی", period: "برای ۳۰ روز", cta: "همین حالا سوپر برفی بگیر", ribbon: "پیشنهاد ویژه", perDay: (n) => `روزی کمتر از ${n} افغانی`,
  missionTitle: "خرید تو فقط یک اشتراک نیست",
  missionBody: "با هر خرید سوپر برفی به افغانستان کمک می‌کنی که ابزارهای آموزشی باکیفیت‌تر و بهتری داشته باشد. پول تو صرف ساختن برفی و ابزارهای تازه برای مردم ما می‌شود.",
  mission: ["درس‌های تازه و باکیفیت‌تر", "برفی هوشمندتر و صدای بهتر", "ابزارهای آموزشی بیشتر برای افغانستان"],
  thanks: "از حمایتت تشکر! 💙",
  active: (d) => `سوپر برفی تا ${d} فعال است`, activeNoEnd: "سوپر برفی فعال است",
  howTitle: "چطور بخرم؟", hesabpay: "حساب‌پی (HesabPay)", comingSoon: "به‌زودی!",
  creditTitle: "خرید با کریدت موبایل",
  creditBody: "برای خرید سوپر برفی می‌توانی کریدت موبایل به این شماره بفرستی. بعد از رسیدن کریدت، سوپر برفی را برای حسابت فعال می‌کنیم.",
  warning: "مهم: پیش از فرستادن هر چیزی، اول در واتس‌اپ پیام بده. ایمیل حساب برفی‌ات را بگو تا دقیق بگوییم چقدر بفرستی.",
  whatsapp: "پیام در واتس‌اپ", copy: "کاپی شماره", copied: "کاپی شد", yourAccount: (e) => `حساب تو: ${e}`,
  perksOnly: "فقط برای سوپر برفی و برفی پلاس",
  lockMistakesTitle: "مرور اشتباه‌ها ویژهٔ سوپر و پلاس است", lockMistakesBody: "با سوپر برفی یا برفی پلاس سوال‌هایی را که اشتباه جواب دادی دوباره تمرین می‌کنی تا دیگر اشتباه نکنی.",
  lockJumpTitle: "امتحان پرش این هفته را دادی", lockJumpBody: "در برنامهٔ رایگان هفته‌ای ۱ امتحان پرش داری و هفتهٔ بعد (از شنبه) دوباره باز می‌شود. با سوپر برفی هر وقت بخواهی.",
  lockCta: "سوپر برفی بگیر", lockLater: "بعداً", superOnly: "سوپر", claim: "بگیر", jumpWeekly: "رایگان: هفته‌ای ۱ امتحان پرش · سوپر: بی‌نهایت",
  region: "کشورت را انتخاب کن", regionAf: "افغانستان", regionIr: "ایران", irCurrency: "تومان", irOld: "قیمت قبلی", irSpecial: "تخفیف ویژه",
  cardTitle: "کارت به کارت", cardBody: "مبلغ را به این کارت واریز کنید:", cardBank: "پست بانک ایران", cardHolder: "به نام", copyCard: "کپی شماره کارت",
  receipt: "حتماً رسید واریز و ایمیل حساب برفی‌تان را به شمارهٔ واتس‌اپ زیر بفرستید تا پلن شما (سوپر برفی یا برفی پلاس) فعال شود.",
  iranTitle: "اگر در ایران هستید", iranBody: "برای خرید سوپر برفی با این شماره در واتس‌اپ هماهنگ کنید.", iranWhatsapp: "هماهنگی در واتس‌اپ (ایران)",
  supportTitle: "پشتیبانی", supportBody: "سوال یا مشکلی داری؟ به ایمیل پشتیبانی برفی بنویس:",
  back: "برگشت", open: "سوپر برفی", openSub: "انرژی بی‌پایان و وقت بیشتر با برفی",
  getSuper: "سوپر برفی بگیر",
  callLimitTitle: "تماس رایگان امروزت تمام شد", callLimitBody: "برنامهٔ رایگان: روزی ۱ تماس ۲ دقیقه‌ای. با سوپر برفی وقت بیشتری برای تماس با برفی داری.",
  chatLimitTitle: "۵ پیام رایگان امروزت تمام شد", chatLimitBody: "با سوپر برفی می‌توانی بی‌نهایت پیام بفرستی.",
  callsLeft: (n) => `رایگان: امروز ${n} تماس مانده`, msgsLeft: (n) => `رایگان: امروز ${n} پیام مانده`,
  superBusy: "برفی مصروف است، کمی بعد دوباره امتحان کن.", signIn: "برای گپ زدن با برفی وارد حسابت شو.", minutes: (n) => `${n} دقیقه`,
  freeAgain: (t) => `دوباره رایگان: ${t}`, goodbye: "وقت تمام شد! برفی خداحافظی می‌کند؛ دفعهٔ بعد می‌بینمت.",
  plusCallLimitTitle: "تماس‌های امروز برفی پلاس تمام شد", plusCallLimitBody: "برفی پلاس: روزی ۲ تماس ۵ دقیقه‌ای. با سوپر برفی وقت بیشتری برای تماس با برفی داری.",
  plusChatLimitTitle: "۱۵ پیام امروزت تمام شد", plusChatLimitBody: "برفی پلاس روزی ۱۵ پیام دارد. با سوپر برفی پیام‌های خیلی بیشتری می‌فرستی.",
  plusCallsLeft: (n) => `پلاس: امروز ${n} تماس مانده`, plusMsgsLeft: (n) => `پلاس: امروز ${n} پیام مانده`,
  energyUpsell: "با سوپر برفی انرژی‌ات هیچ‌وقت تمام نمی‌شود.",
  admin: {
    tab: "سوپر برفی", analytics: "آمار سوپر برفی", list: "کاربران سوپر", search: "جستجوی ایمیل", all: "همه", gift: "رایگان (هدیه)", paid: "پولی", active: "فعال", expired: "تمام‌شده",
    kind: "نوع", chooseKind: "رایگان (هدیه) یا پولی را انتخاب کن.", email: "ایمیل کاربر", amount: "مبلغ پرداخت‌شده (افغانی، اختیاری)", note: "یادداشت (اختیاری)",
    duration: "مدت", durationNeeded: "مدت را با یک عدد درست بنویس.", units: { days: "روز", weeks: "هفته", months: "ماه" }, endsPreview: (d) => `تا ${d} فعال می‌ماند`,
    add: "افزودن کاربر سوپر", added: "کاربر سوپر اضافه شد.",
    expire: "پایان دادن", remove: "حذف", confirmRemove: (e) => `سوپر برفی ${e} حذف شود؟`, confirmExpire: (e) => `سوپر برفی ${e} همین حالا تمام شود؟`,
    noEnd: "بدون تاریخ پایان", endsOn: (d) => `تا ${d}`, sourceApp: "خرید در اپ", noAccount: "هنوز حساب ندارد (وقتی با این ایمیل وارد شود فعال می‌شود)",
    addedBy: (e) => `افزوده: ${e}`, amountAfn: (n) => `${n} افغانی`,
    activeGift: "فعال رایگان", activePaid: "فعال پولی", expiredGift: "تمام‌شده رایگان", expiredPaid: "تمام‌شده پولی", perMonth: "افزوده‌شده در هر ماه",
    missing: "بخش سوپر برفی هنوز روی سرور نصب نشده. فایل supabase/migrations/0020_super_barfi.sql را در SQL Editor اجرا کن (run migration 0020).",
    empty: "هنوز کاربر سوپر نیست.", none: "با این فیلتر کسی نیست.", failed: "کار انجام نشد. دوباره امتحان کن.", invalidEmail: "ایمیل درست نیست.",
  },
};

// ps: needs native review (all strings below)
const ps: SuperText = {
  afOnly: "🇦🇫 اوس مهال یوازې د افغانستان لپاره",
  steps: ["لومړی په واټس‌اپ کې پیغام راکړه. پیغام چمتو دی: پلان، ستا د حساب برېښنالیک او بیه.", "د موبایل کرېډټ دې شمېرې ته ولېږه (هماغه اندازه چې په واټس‌اپ کې یې درته وایو):", "کله چې کرېډټ ورسېد، ستا پلان ستا په حساب کې فعالېږي."],
  missionShort: "ستا پیسې د افغانستان لپاره په نویو درسونو او ښو زده‌کړیزو اوزارونو لګېږي. 💙", hesabpaySoon: "د حساب‌پې (HesabPay) ورکړه ژر.",
  codeAsk: "د تخفیف کوډ لرې؟", compareOpen: "د وړیا، پلس او سوپر پرتله",
  name: "سوپر برفي", title: "سوپر برفي", sub: "له برفي سره ډېر وخت او نه ختمېدونکې انرژي.",
  benefitsTitle: "له سوپر برفي سره", benefits: ["د درسونو لپاره نه ختمېدونکې انرژي", "له برفي سره د زنګ لپاره ډېر وخت", "برفي ته پیغام: بې‌حده پیغامونه", "په تمرین کې د خپلو تېروتنو بیاکتنه", "بې‌حده د ټوپ ازموینې", "د سوپر ځانګړی شال، چوکاټ او رنګ", "ستا د نوم تر څنګ شین تایید نښان", "په هر فعالېدو دوه د پرله‌پسې ورځو ډالونه", "اعلانونه نشته"],
  freeTitle: "وړیا پلان", free: ["ورځې ۱ زنګ، ۲ دقیقې", "ورځې ۵ پیغامونه", "انرژي په ۱۸ ساعتونو کې بېرته ډکېږي", "د ټوپ ازموینه: اونۍ کې ۱ ځل"],
  price: (n) => `۳۰ ورځې ${n} افغانۍ`, priceTodo: "",
  currency: "افغانۍ", period: "د ۳۰ ورځو لپاره", cta: "همدا اوس سوپر برفي واخله", ribbon: "ځانګړې وړاندیز", perDay: (n) => `ورځې له ${n} افغانیو کم`,
  missionTitle: "ستا پېرود یوازې ګډون نه دی",
  missionBody: "د سوپر برفي په هر پېرود سره له افغانستان سره مرسته کوې چې ښه او باکیفیته زده‌کړیز اوزار ولري. ستا پیسې د برفي او زموږ د خلکو لپاره د نویو اوزارونو په جوړولو لګېږي.",
  mission: ["نوي او ښه درسونه", "هوښیار برفي او ښه غږ", "د افغانستان لپاره ډېر زده‌کړیز اوزار"],
  thanks: "ستا له ملاتړ مننه! 💙",
  active: (d) => `سوپر برفي تر ${d} پورې فعال دی`, activeNoEnd: "سوپر برفي فعال دی",
  howTitle: "څنګه یې واخلم؟", hesabpay: "حساب‌پې (HesabPay)", comingSoon: "ژر راځي!",
  creditTitle: "د موبایل کرېډټ په واسطه پېرل",
  creditBody: "د سوپر برفي د پېرلو لپاره دې شمېرې ته د موبایل کرېډټ ولېږه. کله چې کرېډټ ورسېد، ستا په حساب کې سوپر برفي فعالوو.",
  warning: "مهم: د هر څه له لېږلو مخکې لومړی په واټس‌اپ کې پیغام راکړه. د برفي د حساب برېښنالیک راته ووایه چې دقیق درته ووایو څومره ولېږې.",
  whatsapp: "په واټس‌اپ پیغام", copy: "شمېره کاپي کړه", copied: "کاپي شوه", yourAccount: (e) => `ستا حساب: ${e}`,
  perksOnly: "یوازې د سوپر برفي او برفي پلس لپاره",
  lockMistakesTitle: "د تېروتنو بیاکتنه د سوپر او پلس لپاره ده", lockMistakesBody: "له سوپر برفي یا برفي پلس سره هغه پوښتنې بیا تمرینوې چې غلط دې ځواب کړې وې، چې بیا یې غلطې نه کړې.",
  lockJumpTitle: "د دې اونۍ د ټوپ ازموینه دې ورکړه", lockJumpBody: "په وړیا پلان کې اونۍ کې ۱ د ټوپ ازموینه لرې او راتلونکې اونۍ (له شنبې) بیا خلاصېږي. له سوپر برفي سره هر وخت.",
  lockCta: "سوپر برفي واخله", lockLater: "وروسته", superOnly: "سوپر", claim: "واخله", jumpWeekly: "وړیا: اونۍ کې ۱ د ټوپ ازموینه · سوپر: بې‌حده",
  region: "خپل هېواد وټاکه", regionAf: "افغانستان", regionIr: "ایران", irCurrency: "تومان", irOld: "پخوانۍ بیه", irSpecial: "ځانګړې تخفیف",
  cardTitle: "کارت ته کارت", cardBody: "پیسې دې کارت ته ولېږئ:", cardBank: "د ایران پست بانک", cardHolder: "په نوم", copyCard: "د کارت شمېره کاپي کړه",
  receipt: "حتماً د ورکړې رسید او د برفي د حساب برېښنالیک لاندې واټس‌اپ شمېرې ته ولېږئ چې ستاسو پلان (سوپر برفي یا برفي پلس) فعال شي.",
  iranTitle: "که په ایران کې یاست", iranBody: "د سوپر برفي د اخیستو لپاره له دې شمېرې سره په واټس‌اپ کې همغږي وکړئ.", iranWhatsapp: "په واټس‌اپ کې همغږي (ایران)",
  supportTitle: "ملاتړ", supportBody: "پوښتنه یا ستونزه لرې؟ د برفي د ملاتړ برېښنالیک ته ولیکه:",
  back: "شاته", open: "سوپر برفي", openSub: "نه ختمېدونکې انرژي او له برفي سره ډېر وخت",
  getSuper: "سوپر برفي واخله",
  callLimitTitle: "د نن وړیا زنګ دې پای ته ورسېد", callLimitBody: "وړیا پلان: ورځې ۱ زنګ، ۲ دقیقې. په سوپر برفي سره له برفي سره د زنګ لپاره ډېر وخت لرې.",
  chatLimitTitle: "د نن ۵ وړیا پیغامونه دې پای ته ورسېدل", chatLimitBody: "له سوپر برفي سره بې‌حده پیغامونه لېږلی شې.",
  callsLeft: (n) => `وړیا: نن ${n} زنګ پاتې دی`, msgsLeft: (n) => `وړیا: نن ${n} پیغامونه پاتې دي`,
  superBusy: "برفي بوخت دی، لږ وروسته بیا هڅه وکړه.", signIn: "له برفي سره د خبرو لپاره خپل حساب ته ننوځه.", minutes: (n) => `${n} دقیقې`,
  freeAgain: (t) => `بیا وړیا: ${t}`, goodbye: "وخت پای ته ورسېد! برفي خدای پامان وايي؛ بل ځل به دې ووینم.",
  plusCallLimitTitle: "د نن ورځې د برفي پلس زنګونه پای ته ورسېدل", plusCallLimitBody: "برفي پلس: ورځې ۲ زنګونه، هر یو ۵ دقیقې. له سوپر برفي سره د زنګ لپاره ډېر وخت لرې.",
  plusChatLimitTitle: "د نن ۱۵ پیغامونه دې پای ته ورسېدل", plusChatLimitBody: "برفي پلس ورځې ۱۵ پیغامونه لري. له سوپر برفي سره ډېر زیات پیغامونه لېږلی شې.",
  plusCallsLeft: (n) => `پلس: نن ${n} زنګ پاتې دی`, plusMsgsLeft: (n) => `پلس: نن ${n} پیغامونه پاتې دي`,
  energyUpsell: "له سوپر برفي سره دې انرژي هېڅکله نه ختمېږي.",
  admin: {
    tab: "سوپر برفي", analytics: "د سوپر برفي شمېرنه", list: "سوپر کاروونکي", search: "برېښنالیک ولټوه", all: "ټول", gift: "وړیا (ډالۍ)", paid: "پیسه‌يي", active: "فعال", expired: "پای ته رسېدلی",
    kind: "ډول", chooseKind: "وړیا (ډالۍ) یا پیسه‌يي وټاکه.", email: "د کاروونکي برېښنالیک", amount: "ورکړل شوې پیسې (افغانۍ، اختیاري)", note: "یادښت (اختیاري)",
    duration: "موده", durationNeeded: "موده په یوه سمه شمېره ولیکه.", units: { days: "ورځې", weeks: "اونۍ", months: "میاشتې" }, endsPreview: (d) => `تر ${d} پورې فعال پاتې کېږي`,
    add: "سوپر کاروونکی ورزیات کړه", added: "سوپر کاروونکی ورزیات شو.",
    expire: "پای ته یې ورسوه", remove: "لرې کړه", confirmRemove: (e) => `د ${e} سوپر برفي لرې شي؟`, confirmExpire: (e) => `د ${e} سوپر برفي همدا اوس پای ته ورسېږي؟`,
    noEnd: "د پای نېټه نه لري", endsOn: (d) => `تر ${d} پورې`, sourceApp: "په اپ کې پېرل شوی", noAccount: "تر اوسه حساب نه لري (چې په دې برېښنالیک ننوځي فعالېږي)",
    addedBy: (e) => `ورزیات کړی: ${e}`, amountAfn: (n) => `${n} افغانۍ`,
    activeGift: "فعال وړیا", activePaid: "فعال پیسه‌يي", expiredGift: "پای ته رسېدلي وړیا", expiredPaid: "پای ته رسېدلي پیسه‌يي", perMonth: "په هره میاشت کې ورزیات شوي",
    missing: "د سوپر برفي برخه تر اوسه په سرور کې نه ده نصب شوې. supabase/migrations/0020_super_barfi.sql په SQL Editor کې وچلوه (run migration 0020).",
    empty: "تر اوسه سوپر کاروونکی نشته.", none: "په دې فلټر کې څوک نشته.", failed: "کار ونه شو. بیا هڅه وکړه.", invalidEmail: "برېښنالیک سم نه دی.",
  },
};

const en: SuperText = {
  afOnly: "🇦🇫 Afghanistan only, for now",
  steps: ["First message us on WhatsApp. The message is ready: your plan, account email and price.", "Send mobile credit to this number (the amount we confirm on WhatsApp):", "When it arrives, your plan turns on for your account."],
  missionShort: "Your money goes into new lessons and better learning tools for Afghanistan. 💙", hesabpaySoon: "Paying with HesabPay is coming soon.",
  codeAsk: "Have a discount code?", compareOpen: "Compare Free, Plus and Super",
  name: "Barfi Super", title: "Barfi Super", sub: "More time with Barfi and unlimited energy.",
  benefitsTitle: "With Barfi Super", benefits: ["Unlimited energy for lessons", "More call time with Barfi", "Text Barfi: unlimited messages", "Practise your mistakes", "Unlimited jump exams", "The Super scarf, frame and colour", "A blue verified badge by your name", "Two streak shields each time it starts", "No ads"],
  freeTitle: "Free plan", free: ["1 call a day, 2 minutes", "5 messages a day", "Energy refills in 18 hours", "Jump exams: 1 a week"],
  price: (n) => `30 days, ${n} AFN`, priceTodo: "",
  currency: "AFN", period: "for 30 days", cta: "Get Barfi Super now", ribbon: "Special offer", perDay: (n) => `Less than ${n} AFN a day`,
  missionTitle: "More than a subscription",
  missionBody: "Every Barfi Super purchase helps Afghanistan get better, higher-quality learning tools. Your money goes into building Barfi and new tools for our people.",
  mission: ["New, better lessons", "A smarter Barfi with a better voice", "More learning tools for Afghanistan"],
  thanks: "Thank you for your support! 💙",
  active: (d) => `Barfi Super is active until ${d}`, activeNoEnd: "Barfi Super is active",
  howTitle: "How to buy", hesabpay: "HesabPay", comingSoon: "Coming soon!",
  creditTitle: "Pay with mobile credit",
  creditBody: "You can send mobile credit to this number to buy Barfi Super. When it arrives, we turn on Barfi Super for your account.",
  warning: "Important: message us on WhatsApp first, before sending anything. Tell us your Barfi account email and we'll tell you exactly how much to send.",
  whatsapp: "Message on WhatsApp", copy: "Copy number", copied: "Copied", yourAccount: (e) => `Your account: ${e}`,
  perksOnly: "Barfi Super and Barfi Plus only",
  lockMistakesTitle: "Mistakes practice is for Super and Plus", lockMistakesBody: "With Barfi Super or Barfi Plus you practise the questions you got wrong until you get them right.",
  lockJumpTitle: "You've taken this week's jump exam", lockJumpBody: "The free plan has 1 jump exam a week; it opens again next week (from Saturday). With Barfi Super, whenever you like.",
  lockCta: "Get Barfi Super", lockLater: "Later", superOnly: "Super", claim: "Take it", jumpWeekly: "Free: 1 jump exam a week · Super: unlimited",
  region: "Choose your country", regionAf: "Afghanistan", regionIr: "Iran", irCurrency: "toman", irOld: "Regular price", irSpecial: "Special discount",
  cardTitle: "Card to card", cardBody: "Transfer the amount to this card:", cardBank: "Post Bank of Iran", cardHolder: "Card holder", copyCard: "Copy card number",
  receipt: "Be sure to send the payment receipt and your Barfi account email to the WhatsApp number below, and we'll turn on your plan (Barfi Super or Barfi Plus).",
  iranTitle: "If you're in Iran", iranBody: "To get Barfi Super, arrange it with this number on WhatsApp.", iranWhatsapp: "Arrange on WhatsApp (Iran)",
  supportTitle: "Support", supportBody: "Questions or a problem? Write to Barfi support:",
  back: "Back", open: "Barfi Super", openSub: "Unlimited energy and more time with Barfi",
  getSuper: "Get Barfi Super",
  callLimitTitle: "Today's free call is used", callLimitBody: "Free plan: 1 call a day, 2 minutes. Barfi Super gives you more call time with Barfi.",
  chatLimitTitle: "You've used today's 5 free messages", chatLimitBody: "With Barfi Super you can send unlimited messages.",
  callsLeft: (n) => `Free: ${n} call left today`, msgsLeft: (n) => `Free: ${n} messages left today`,
  superBusy: "Barfi is busy, try again later.", signIn: "Sign in to talk with Barfi.", minutes: (n) => `${n} minutes`,
  freeAgain: (t) => `Free again: ${t}`, goodbye: "Time's up! Barfi says goodbye. See you next time.",
  plusCallLimitTitle: "Today's Barfi Plus calls are used", plusCallLimitBody: "Barfi Plus: 2 calls a day, 5 minutes each. Barfi Super gives you more call time with Barfi.",
  plusChatLimitTitle: "You've used today's 15 messages", plusChatLimitBody: "Barfi Plus has 15 messages a day. With Barfi Super you can send many more.",
  plusCallsLeft: (n) => `Plus: ${n} calls left today`, plusMsgsLeft: (n) => `Plus: ${n} messages left today`,
  energyUpsell: "With Barfi Super your energy never runs out.",
  admin: {
    tab: "Super Barfi", analytics: "Super Barfi analytics", list: "Super users", search: "Search email", all: "All", gift: "Free (gift)", paid: "Paid", active: "Active", expired: "Expired",
    kind: "Type", chooseKind: "Choose Free (gift) or Paid.", email: "User's email", amount: "Amount paid (AFN, optional)", note: "Note (optional)",
    duration: "Duration", durationNeeded: "Enter the duration as a whole number.", units: { days: "Days", weeks: "Weeks", months: "Months" }, endsPreview: (d) => `Active until ${d}`,
    add: "Add Super user", added: "Super user added.",
    expire: "Expire now", remove: "Remove", confirmRemove: (e) => `Remove Barfi Super for ${e}?`, confirmExpire: (e) => `End Barfi Super for ${e} now?`,
    noEnd: "No end date", endsOn: (d) => `until ${d}`, sourceApp: "Bought in app", noAccount: "No account yet (works once they sign in with this email)",
    addedBy: (e) => `added by ${e}`, amountAfn: (n) => `${n} AFN`,
    activeGift: "Active free", activePaid: "Active paid", expiredGift: "Expired free", expiredPaid: "Expired paid", perMonth: "Added per month",
    missing: "Super Barfi isn't installed on the server yet. Run supabase/migrations/0020_super_barfi.sql in the Supabase SQL Editor (run migration 0020).",
    empty: "No Super users yet.", none: "Nobody matches this filter.", failed: "That didn't work. Try again.", invalidEmail: "That email doesn't look right.",
  },
};

export const SUPER_TEXT: Record<SuperLang, SuperText> = { fa, ps, en };
export const superText = (lang: string | null | undefined): SuperText => SUPER_TEXT[lang === "ps" ? "ps" : lang === "en" ? "en" : "fa"];
export function useSuperText(): SuperText { return superText(useStore((s) => s.language)); }
