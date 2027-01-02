// Strings for Barfi Plus (برفی پلاس), the discount code on the Buy page, and Admin › Discount codes, in Dari (fa),
// Pashto (ps) and English (en). fa/ps read right to left.
// ps: EVERY Pashto string in this file is new (Dec 31 2026) and needs a native-speaker review.
// Barfi is always برفی / برفي. No other language-learning app is ever named.
// Owner rules (Dec 31 2026): Plus's limits ARE shown on its details; Super's limits are still NOT shown (superPlan.ts).
// Plus does not remove ads.
import { useStore } from "../store";

export type DiscountReason = "bad_plan" | "not_found" | "inactive" | "expired" | "wrong_plan" | "used_up" | "already_used" | "sign-in" | "offline" | "missing";

export interface PlanText {
  pick: string; superTab: string; plusTab: string;
  plusName: string; plusTitle: string; plusSub: string; plusBenefitsTitle: string; plusBenefits: string[]; plusAds: string;
  plusCta: string; plusActive(d: string): string; plusActiveNoEnd: string; plusOpenSub: string;
  compareTitle: string; compareRows: { label: string; free: string; plus: string; super: string }[];
  code: {
    title: string; label: string; placeholder: string; apply: string; remove: string; checking: string;
    applied(code: string, off: string): string; oldPrice: string; newPrice: string; free: string;
    tellUs: string; reasons: Record<DiscountReason, string>;
    /** 0026: a free code with a duration switches the plan on at once. */
    granted(plan: string, end: string): string; grantedForever(plan: string): string; forLength(d: string): string;
  };
  waMessage(plan: string, email: string, code: string | null, price: string): string;
  admin: {
    plan: string; super: string; plus: string; codeApplied(code: string, price: string): string;
    codes: {
      tab: string; title: string; new: string; edit: string; code: string; kind: string; percent: string; amount: string; value: string;
      plans: string; maxUses: string; expires: string; active: string; note: string; save: string; saved: string; cancel: string;
      turnOff: string; turnOn: string; on: string; off: string; expired: string; empty: string; failed: string;
      uses: string; users: string; applied: string; discountTotal: string; revenue: string; lastUsed: string; never: string;
      noLimit: string; noExpiry: string; badCode: string; badValue: string; choosePlan: string;
      missing: string; percentOff(n: string): string; afnOff(n: string): string; usesOf(n: string, m: string): string;
      /** 0026: how long the plan a code gives lasts. */
      length: string; lengthHint: string; days: string; months: string; forever: string; count: string; badLength: string;
      nDays(n: string, count: number): string; nMonths(n: string, count: number): string; lengthUsual: string; freeFor(d: string): string;
      copy: string; copied: string; lengthMissing: string;
    };
  };
}

const fa: PlanText = {
  pick: "پلن خود را انتخاب کن", superTab: "سوپر برفی", plusTab: "برفی پلاس",
  plusName: "برفی پلاس", plusTitle: "برفی پلاس", plusSub: "همهٔ امکانات سوپر برفی با قیمت کمتر؛ فقط تبلیغات برداشته نمی‌شود.",
  plusBenefitsTitle: "با برفی پلاس",
  plusBenefits: ["۲ برابر انرژی (۶۰ به جای ۳۰)", "روزی ۲ تماس ۵ دقیقه‌ای با برفی", "پیام به برفی: روزی ۱۵ پیام", "مرور اشتباه‌هایت در تمرین", "امتحان پرش بی‌نهایت", "شال، قاب و رنگ ویژه", "نشان تأیید خاکستری کنار نامت", "۱ سپر روز پیاپی با هر بار فعال شدن"],
  plusAds: "برفی پلاس تبلیغات را برنمی‌دارد. برای بدون تبلیغات، سوپر برفی را بگیر.",
  plusCta: "همین حالا برفی پلاس بگیر", plusActive: (d) => `برفی پلاس تا ${d} فعال است`, plusActiveNoEnd: "برفی پلاس فعال است",
  plusOpenSub: "۲ برابر انرژی و وقت بیشتر با برفی",
  compareTitle: "مقایسهٔ پلن‌ها",
  compareRows: [
    { label: "قیمت ۳۰ روزه", free: "رایگان", plus: "۴۹ افغانی", super: "۹۹ افغانی" },
    { label: "انرژی", free: "۳۰", plus: "۶۰", super: "بی‌پایان" },
    { label: "تماس با برفی", free: "روزی ۱ تماس ۲ دقیقه‌ای", plus: "روزی ۲ تماس ۵ دقیقه‌ای", super: "وقت بیشتر" },
    { label: "پیام به برفی", free: "روزی ۵ پیام", plus: "روزی ۱۵ پیام", super: "بی‌نهایت پیام" },
    { label: "سپر روز پیاپی", free: "—", plus: "۱", super: "۲" },
    { label: "نشان", free: "—", plus: "خاکستری", super: "آبی" },
    { label: "تبلیغات", free: "دارد", plus: "دارد", super: "ندارد" },
  ],
  code: {
    title: "کد تخفیف", label: "کد تخفیف داری؟", placeholder: "کد را بنویس", apply: "اعمال", remove: "برداشتن", checking: "در حال بررسی…",
    applied: (c, off) => `کد ${c} اعمال شد: ${off} افغانی تخفیف`, oldPrice: "قیمت قبلی", newPrice: "قیمت با تخفیف", free: "رایگان",
    tellUs: "در واتس‌اپ کد تخفیفت را هم بگو؛ پیام آماده شده است.",
    granted: (p, d) => `${p} تا ${d} برایت فعال شد!`, grantedForever: (p) => `${p} برای همیشه برایت فعال شد!`, forLength: (d) => `مدت: ${d}`,
    reasons: {
      bad_plan: "این پلن پیدا نشد.", not_found: "این کد وجود ندارد.", inactive: "این کد دیگر فعال نیست.", expired: "تاریخ این کد گذشته است.",
      wrong_plan: "این کد برای این پلن نیست.", used_up: "ظرفیت این کد پر شده است.", already_used: "این کد را قبلاً استفاده کرده‌ای.",
      "sign-in": "برای استفاده از کد تخفیف وارد حسابت شو.", offline: "اینترنت وصل نیست. دوباره امتحان کن.", missing: "کدهای تخفیف هنوز فعال نشده‌اند.",
    },
  },
  waMessage: (plan, email, code, price) => `سلام! می‌خواهم ${plan} بخرم.\nایمیل حساب برفی: ${email || "—"}${code ? `\nکد تخفیف: ${code}` : ""}\nقیمت: ${price} افغانی`,
  admin: {
    plan: "پلن", super: "سوپر برفی", plus: "برفی پلاس", codeApplied: (c, p) => `کد ${c} برای این کاربر پرداخت‌شده ثبت شد (${p} افغانی).`,
    codes: {
      tab: "کدهای تخفیف", title: "کدهای تخفیف", new: "کد تازه", edit: "ویرایش", code: "کد (حروف لاتین و عدد)", kind: "نوع تخفیف", percent: "درصد", amount: "مبلغ ثابت (افغانی)", value: "مقدار",
      plans: "برای کدام پلن", maxUses: "حداکثر استفاده (اختیاری)", expires: "تاریخ پایان (اختیاری)", active: "فعال", note: "یادداشت (اختیاری)", save: "ذخیره", saved: "کد ذخیره شد.", cancel: "لغو",
      turnOff: "غیرفعال کن", turnOn: "فعال کن", on: "فعال", off: "غیرفعال", expired: "تاریخ گذشته", empty: "هنوز کد تخفیفی نیست.", failed: "کار انجام نشد. دوباره امتحان کن.",
      uses: "استفاده", users: "کاربران", applied: "در انتظار پرداخت", discountTotal: "مجموع تخفیف", revenue: "درآمد پس از تخفیف", lastUsed: "آخرین استفاده", never: "هنوز نه",
      noLimit: "بدون محدودیت", noExpiry: "بدون تاریخ پایان", badCode: "کد باید ۳ تا ۳۲ حرف لاتین، عدد، - یا _ باشد.", badValue: "مقدار درست نیست (درصد: ۱ تا ۱۰۰).", choosePlan: "دست‌کم یک پلن را انتخاب کن.",
      missing: "کدهای تخفیف هنوز روی سرور نصب نشده. فایل supabase/migrations/0025_barfi_plus_and_discount_codes.sql را در SQL Editor اجرا کن (run migration 0025).",
      percentOff: (n) => `${n}٪ تخفیف`, afnOff: (n) => `${n} افغانی تخفیف`, usesOf: (n, m) => `${n} از ${m}`,
      length: "مدت پلن", lengthHint: "خالی = مدت عادی پلن (۳۰ روز)", days: "روز", months: "ماه", forever: "دائمی", count: "تعداد",
      badLength: "مدت درست نیست (روز: ۱ تا ۳۶۵۰، ماه: ۱ تا ۱۲۰).", nDays: (n) => `${n} روز`, nMonths: (n) => `${n} ماه`,
      lengthUsual: "مدت عادی (۳۰ روز)", freeFor: (d) => `${d} رایگان`, copy: "کپی کد", copied: "کپی شد",
      lengthMissing: "برای مدت پلن، فایل supabase/migrations/0026_discount_code_durations.sql را در SQL Editor اجرا کن (run migration 0026).",
    },
  },
};

// ps: needs native review (all strings below)
const ps: PlanText = {
  pick: "خپل پلان وټاکه", superTab: "سوپر برفي", plusTab: "برفي پلس",
  plusName: "برفي پلس", plusTitle: "برفي پلس", plusSub: "د سوپر برفي ټول امکانات په کمه بیه؛ یوازې اعلانونه نه لرې کوي.",
  plusBenefitsTitle: "له برفي پلس سره",
  plusBenefits: ["دوه چنده انرژي (۶۰ د ۳۰ پر ځای)", "ورځې ۲ زنګونه له برفي سره، هر یو ۵ دقیقې", "برفي ته پیغام: ورځې ۱۵ پیغامونه", "په تمرین کې د خپلو تېروتنو بیاکتنه", "بې‌حده د ټوپ ازموینې", "ځانګړی شال، چوکاټ او رنګ", "ستا د نوم تر څنګ خړ تایید نښان", "په هر فعالېدو ۱ د پرله‌پسې ورځو ډال"],
  plusAds: "برفي پلس اعلانونه نه لرې کوي. د اعلانونو پرته لپاره سوپر برفي واخله.",
  plusCta: "همدا اوس برفي پلس واخله", plusActive: (d) => `برفي پلس تر ${d} پورې فعال دی`, plusActiveNoEnd: "برفي پلس فعال دی",
  plusOpenSub: "دوه چنده انرژي او له برفي سره ډېر وخت",
  compareTitle: "د پلانونو پرتله",
  compareRows: [
    { label: "د ۳۰ ورځو بیه", free: "وړیا", plus: "۴۹ افغانۍ", super: "۹۹ افغانۍ" },
    { label: "انرژي", free: "۳۰", plus: "۶۰", super: "نه ختمېدونکې" },
    { label: "له برفي سره زنګ", free: "ورځې ۱ زنګ، ۲ دقیقې", plus: "ورځې ۲ زنګونه، ۵ دقیقې", super: "ډېر وخت" },
    { label: "برفي ته پیغام", free: "ورځې ۵ پیغامونه", plus: "ورځې ۱۵ پیغامونه", super: "بې‌حده پیغامونه" },
    { label: "د پرله‌پسې ورځو ډال", free: "—", plus: "۱", super: "۲" },
    { label: "نښان", free: "—", plus: "خړ", super: "شین" },
    { label: "اعلانونه", free: "لري", plus: "لري", super: "نه لري" },
  ],
  code: {
    title: "د تخفیف کوډ", label: "د تخفیف کوډ لرې؟", placeholder: "کوډ ولیکه", apply: "پلی کړه", remove: "لرې کړه", checking: "کتل کېږي…",
    applied: (c, off) => `کوډ ${c} پلی شو: ${off} افغانۍ تخفیف`, oldPrice: "پخوانۍ بیه", newPrice: "له تخفیف سره بیه", free: "وړیا",
    tellUs: "په واټس‌اپ کې خپل د تخفیف کوډ هم ووایه؛ پیغام چمتو شوی دی.",
    granted: (p, d) => `${p} تر ${d} پورې درته فعال شو!`, grantedForever: (p) => `${p} د تل لپاره درته فعال شو!`, forLength: (d) => `موده: ${d}`,
    reasons: {
      bad_plan: "دا پلان ونه موندل شو.", not_found: "دا کوډ نشته.", inactive: "دا کوډ نور فعال نه دی.", expired: "د دې کوډ نېټه تېره شوې ده.",
      wrong_plan: "دا کوډ د دې پلان لپاره نه دی.", used_up: "د دې کوډ ظرفیت ډک شوی دی.", already_used: "دا کوډ دې مخکې کارولی دی.",
      "sign-in": "د تخفیف کوډ د کارولو لپاره خپل حساب ته ننوځه.", offline: "انټرنېټ نشته. بیا هڅه وکړه.", missing: "د تخفیف کوډونه تر اوسه نه دي فعال شوي.",
    },
  },
  waMessage: (plan, email, code, price) => `سلام! غواړم ${plan} واخلم.\nد برفي د حساب برېښنالیک: ${email || "—"}${code ? `\nد تخفیف کوډ: ${code}` : ""}\nبیه: ${price} افغانۍ`,
  admin: {
    plan: "پلان", super: "سوپر برفي", plus: "برفي پلس", codeApplied: (c, p) => `د دې کاروونکي لپاره کوډ ${c} ورکړل شوی ثبت شو (${p} افغانۍ).`,
    codes: {
      tab: "د تخفیف کوډونه", title: "د تخفیف کوډونه", new: "نوی کوډ", edit: "سمول", code: "کوډ (لاتین توري او شمېرې)", kind: "د تخفیف ډول", percent: "سلنه", amount: "ټاکلې اندازه (افغانۍ)", value: "اندازه",
      plans: "د کوم پلان لپاره", maxUses: "تر ټولو ډېر کارول (اختیاري)", expires: "د پای نېټه (اختیاري)", active: "فعال", note: "یادښت (اختیاري)", save: "خوندي کړه", saved: "کوډ خوندي شو.", cancel: "لغوه",
      turnOff: "غیرفعال یې کړه", turnOn: "فعال یې کړه", on: "فعال", off: "غیرفعال", expired: "نېټه تېره", empty: "تر اوسه د تخفیف کوډ نشته.", failed: "کار ونه شو. بیا هڅه وکړه.",
      uses: "کارونې", users: "کاروونکي", applied: "د ورکړې په تمه", discountTotal: "ټول تخفیف", revenue: "له تخفیف وروسته عاید", lastUsed: "وروستی ځل", never: "تر اوسه نه",
      noLimit: "بې له حده", noExpiry: "د پای نېټه نه لري", badCode: "کوډ باید له ۳ تر ۳۲ لاتین توري، شمېرې، - یا _ وي.", badValue: "اندازه سمه نه ده (سلنه: له ۱ تر ۱۰۰).", choosePlan: "لږ تر لږه یو پلان وټاکه.",
      missing: "د تخفیف کوډونه تر اوسه په سرور کې نه دي نصب شوي. supabase/migrations/0025_barfi_plus_and_discount_codes.sql په SQL Editor کې وچلوه (run migration 0025).",
      percentOff: (n) => `${n}٪ تخفیف`, afnOff: (n) => `${n} افغانۍ تخفیف`, usesOf: (n, m) => `${n} له ${m}`,
      // ps: 0026 strings below need a native-speaker review.
      length: "د پلان موده", lengthHint: "تش = د پلان عادي موده (۳۰ ورځې)", days: "ورځې", months: "میاشتې", forever: "تل لپاره", count: "شمېر",
      badLength: "موده سمه نه ده (ورځې: له ۱ تر ۳۶۵۰، میاشتې: له ۱ تر ۱۲۰).", nDays: (n) => `${n} ورځې`, nMonths: (n) => `${n} میاشتې`,
      lengthUsual: "عادي موده (۳۰ ورځې)", freeFor: (d) => `${d} وړیا`, copy: "کوډ کاپي کړه", copied: "کاپي شو",
      lengthMissing: "د پلان مودې لپاره، supabase/migrations/0026_discount_code_durations.sql په SQL Editor کې وچلوه (run migration 0026).",
    },
  },
};

const en: PlanText = {
  pick: "Choose your plan", superTab: "Barfi Super", plusTab: "Barfi Plus",
  plusName: "Barfi Plus", plusTitle: "Barfi Plus", plusSub: "Everything in Barfi Super for less; it just doesn't remove ads.",
  plusBenefitsTitle: "With Barfi Plus",
  plusBenefits: ["2x energy (60 instead of 30)", "2 calls a day with Barfi, 5 minutes each", "Text Barfi: 15 messages a day", "Practise your mistakes", "Unlimited jump exams", "The special scarf, frame and colour", "A gray verified badge by your name", "1 streak shield each time it starts"],
  plusAds: "Barfi Plus doesn't remove ads. For no ads, get Barfi Super.",
  plusCta: "Get Barfi Plus now", plusActive: (d) => `Barfi Plus is active until ${d}`, plusActiveNoEnd: "Barfi Plus is active",
  plusOpenSub: "2x energy and more time with Barfi",
  compareTitle: "Compare plans",
  compareRows: [
    { label: "Price for 30 days", free: "Free", plus: "49 AFN", super: "99 AFN" },
    { label: "Energy", free: "30", plus: "60", super: "Unlimited" },
    { label: "Calls with Barfi", free: "1 call a day, 2 min", plus: "2 calls a day, 5 min", super: "More call time" },
    { label: "Text Barfi", free: "5 messages a day", plus: "15 messages a day", super: "Unlimited messages" },
    { label: "Streak shields", free: "—", plus: "1", super: "2" },
    { label: "Badge", free: "—", plus: "Gray", super: "Blue" },
    { label: "Ads", free: "Yes", plus: "Yes", super: "No" },
  ],
  code: {
    title: "Discount code", label: "Have a discount code?", placeholder: "Enter code", apply: "Apply", remove: "Remove", checking: "Checking…",
    applied: (c, off) => `Code ${c} applied: ${off} AFN off`, oldPrice: "Regular price", newPrice: "Price with discount", free: "Free",
    tellUs: "Mention your discount code on WhatsApp too; the message is ready.",
    granted: (p, d) => `${p} is on for you until ${d}!`, grantedForever: (p) => `${p} is on for you, with no end!`, forLength: (d) => `Length: ${d}`,
    reasons: {
      bad_plan: "That plan wasn't found.", not_found: "That code doesn't exist.", inactive: "That code isn't active any more.", expired: "That code has expired.",
      wrong_plan: "That code isn't for this plan.", used_up: "That code has been used up.", already_used: "You've already used this code.",
      "sign-in": "Sign in to use a discount code.", offline: "You're offline. Try again.", missing: "Discount codes aren't turned on yet.",
    },
  },
  waMessage: (plan, email, code, price) => `Hi! I'd like to buy ${plan}.\nBarfi account email: ${email || "—"}${code ? `\nDiscount code: ${code}` : ""}\nPrice: ${price} AFN`,
  admin: {
    plan: "Plan", super: "Barfi Super", plus: "Barfi Plus", codeApplied: (c, p) => `Code ${c} recorded as paid for this user (${p} AFN).`,
    codes: {
      tab: "Discount codes", title: "Discount codes", new: "New code", edit: "Edit", code: "Code (Latin letters and digits)", kind: "Discount type", percent: "Percent", amount: "Fixed amount (AFN)", value: "Value",
      plans: "For which plan", maxUses: "Max uses (optional)", expires: "Expires on (optional)", active: "Active", note: "Note (optional)", save: "Save", saved: "Code saved.", cancel: "Cancel",
      turnOff: "Turn off", turnOn: "Turn on", on: "Active", off: "Off", expired: "Expired", empty: "No discount codes yet.", failed: "That didn't work. Try again.",
      uses: "Uses", users: "Users", applied: "Waiting for payment", discountTotal: "Total discount", revenue: "Revenue after discount", lastUsed: "Last used", never: "Not yet",
      noLimit: "No limit", noExpiry: "No expiry", badCode: "A code is 3 to 32 Latin letters, digits, - or _.", badValue: "That value isn't right (percent: 1 to 100).", choosePlan: "Choose at least one plan.",
      missing: "Discount codes aren't installed on the server yet. Run supabase/migrations/0025_barfi_plus_and_discount_codes.sql in the Supabase SQL Editor (run migration 0025).",
      percentOff: (n) => `${n}% off`, afnOff: (n) => `${n} AFN off`, usesOf: (n, m) => `${n} of ${m}`,
      length: "Plan length", lengthHint: "Empty = the plan's usual length (30 days)", days: "Days", months: "Months", forever: "No end", count: "How many",
      badLength: "That length isn't right (days: 1 to 3650, months: 1 to 120).", nDays: (n, c) => `${n} day${c === 1 ? "" : "s"}`, nMonths: (n, c) => `${n} month${c === 1 ? "" : "s"}`,
      lengthUsual: "Usual length (30 days)", freeFor: (d) => `${d} free`, copy: "Copy code", copied: "Copied",
      lengthMissing: "For plan lengths, run supabase/migrations/0026_discount_code_durations.sql in the Supabase SQL Editor (run migration 0026).",
    },
  },
};

export const PLAN_TEXT: Record<"fa" | "ps" | "en", PlanText> = { fa, ps, en };
export const planText = (lang: string | null | undefined): PlanText => PLAN_TEXT[lang === "ps" ? "ps" : lang === "en" ? "en" : "fa"];
export function usePlanText(): PlanText { return planText(useStore((s) => s.language)); }
