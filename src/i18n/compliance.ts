// Text for the launch-checklist features (Dec 2026): delete my account, the analytics cookie choice, the age question
// and parent's consent in onboarding, the sign-up agreement, and the links to the refund and cookie policies.
// Dari (fa), Pashto (ps) and English (en), like i18n/guest.ts. fa/ps read right to left.
// ps: EVERY Pashto string in this file is new (Dec 2026) and needs a native-speaker review.
import { useStore } from "../store";

export type ComplianceLang = "fa" | "ps" | "en";
export type AgeGroup = "u13" | "13-15" | "16+";

export interface ComplianceText {
  // legal links
  refundPolicy: string; cookiePolicy: string;
  // delete my account
  deleteOpen: string; deleteTitle: string; deleteBody: string; deleteList: string[]; deleteKeep: string;
  deleteConfirmLabel: string; deleteConfirm: string; deleting: string; deleted: string;
  deleteErrors: { missing: string; admin: string; network: string; other: string };
  // analytics cookie choice
  consentTitle: string; consentBody: string; consentAccept: string; consentDecline: string;
  analyticsTitle: string; analyticsOn: string; analyticsOff: string; analyticsHint: string;
  // age and parent's consent (onboarding)
  ageQ: string; ages: Record<AgeGroup, string>; ageWhy: string;
  parentTitle: string; parentBody: string; parentCheck: string;
  teenNote: string;
  // sign-up agreement
  agreeBefore: string; agreeAnd: string; agreeAfter: string; agreeAge: string;
  gateNotice: string;
}

const fa: ComplianceText = {
  refundPolicy: "پالیسی بازپرداخت", cookiePolicy: "پالیسی کوکی",
  deleteOpen: "حذف حساب و معلومات من",
  deleteTitle: "حساب برفی‌ات حذف شود؟",
  deleteBody: "این کار برگشت ندارد. این‌ها برای همیشه پاک می‌شوند:",
  deleteList: ["حساب و ایمیل تو", "پیشرفت، XP، ردیف روزها و جایزه‌ها", "پروفایل، لیگ، دوستان، پست‌ها و تشویق‌ها", "خلاصه‌های گفتگو با برفی و واژه‌های تازه", "الماس‌ها و سوپر برفی که هنوز مانده"],
  deleteKeep: "نه، حسابم بماند",
  deleteConfirmLabel: "می‌دانم که حسابم و همه پیشرفتم برای همیشه پاک می‌شود.",
  deleteConfirm: "بله، برای همیشه حذف کن",
  deleting: "در حال حذف…",
  deleted: "حساب و معلومات تو حذف شد.",
  deleteErrors: {
    missing: "حذف از داخل اپ هنوز روی سرور فعال نیست. لطفاً از ایمیل حسابت به barfi.support@gmail.com بنویس تا حسابت را حذف کنیم.",
    admin: "حساب مدیر را نمی‌شود این‌جا حذف کرد. اول از فهرست مدیران برداشته شو.",
    network: "برای حذف حساب باید به انترنت وصل باشی.",
    other: "حذف انجام نشد. کمی بعد دوباره امتحان کن یا به barfi.support@gmail.com بنویس.",
  },
  consentTitle: "کوکی‌ها در برفی",
  consentBody: "برفی برای کار کردن، پیشرفت و ورود تو را روی همین دستگاه نگه می‌دارد (ضروری). اگر اجازه بدهی، Google Analytics هم می‌شمارد کدام صفحه‌ها باز می‌شوند؛ بدون نام، ایمیل یا هر چیزی که می‌نویسی. اعلان تجارتی نداریم.",
  consentAccept: "اجازه می‌دهم",
  consentDecline: "نه، فقط ضروری",
  analyticsTitle: "آمار استفاده (Google Analytics)",
  analyticsOn: "روشن", analyticsOff: "خاموش",
  analyticsHint: "فقط شمردن صفحه‌های باز شده، بدون نام و ایمیل. هر وقت بخواهی تغییرش بده.",
  ageQ: "چند سال داری؟",
  ages: { u13: "کمتر از ۱۳ سال", "13-15": "۱۳ تا ۱۵ سال", "16+": "۱۶ سال یا بیشتر" },
  ageWhy: "این را فقط می‌پرسیم تا برفی برای سن تو مناسب باشد. سن دقیق یا تاریخ تولد نمی‌پرسیم.",
  parentTitle: "یک بزرگ‌تر کنارت باشد",
  parentBody: "اگر کمتر از ۱۳ سال داری، پدر، مادر یا سرپرستت باید شرایط استفاده و پالیسی حریم خصوصی برفی را بخواند، قبول کند و در ساختن حساب کمکت کند. به جای نام کامل، یک لقب بنویس.",
  parentCheck: "من پدر، مادر یا سرپرست این یادگیرنده هستم و شرایط استفاده و پالیسی حریم خصوصی را قبول دارم.",
  teenNote: "نامی که می‌نویسی در لیگ به دیگران دیده می‌شود. بهتر است یک لقب بنویسی، نه نام کامل.",
  agreeBefore: "با", agreeAnd: "و", agreeAfter: "برفی موافقم.",
  agreeAge: "۱۳ سال یا بیشتر دارم، یا پدر، مادر یا سرپرستم موافق است.",
  gateNotice: "با ادامه دادن، شرایط استفاده و پالیسی حریم خصوصی برفی را قبول می‌کنی.",
};

const ps: ComplianceText = {
  refundPolicy: "د پیسو د بېرته ورکولو تګلاره", cookiePolicy: "د کوکیز تګلاره",
  deleteOpen: "زما حساب او معلومات ړنګ کړه",
  deleteTitle: "ستا د برفي حساب دې ړنګ شي؟",
  deleteBody: "دا کار بېرته نه راګرځي. دا ټول د تل لپاره پاکېږي:",
  deleteList: ["ستا حساب او برېښنالیک", "پرمختګ، XP، د ورځو لړۍ او انعامونه", "پروفایل، لیګ، ملګري، پوسټونه او هڅونې", "له برفي سره د خبرو لنډیزونه او نوې کلمې", "پاتې الماسونه او سوپر برفي"],
  deleteKeep: "نه، حساب مې دې پاتې شي",
  deleteConfirmLabel: "پوهېږم چې زما حساب او ټول پرمختګ د تل لپاره پاکېږي.",
  deleteConfirm: "هو، د تل لپاره یې ړنګ کړه",
  deleting: "ړنګېږي…",
  deleted: "ستا حساب او معلومات ړنګ شول.",
  deleteErrors: {
    missing: "له اپ دننه ړنګول لا په سرور کې فعال نه دي. مهرباني وکړه له خپل حساب برېښنالیک څخه barfi.support@gmail.com ته ولیکه چې حساب دې ړنګ کړو.",
    admin: "د مدیر حساب دلته نه شي ړنګېدای. لومړی د مدیرانو له لېست څخه لرې شه.",
    network: "د حساب د ړنګولو لپاره باید انټرنېټ ته وصل یې.",
    other: "ړنګول ونه شول. لږ وروسته بیا هڅه وکړه یا barfi.support@gmail.com ته ولیکه.",
  },
  consentTitle: "په برفي کې کوکیز",
  consentBody: "برفي د کار لپاره ستا پرمختګ او ننوتل په همدې وسیله ساتي (اړین). که اجازه ورکړې، Google Analytics هم شمېري چې کومې پاڼې پرانیستل کېږي؛ پرته له نوم، برېښنالیک یا هغه څه چې ته یې لیکې. سوداګریز اعلانونه نه لرو.",
  consentAccept: "اجازه ورکوم",
  consentDecline: "نه، یوازې اړین",
  analyticsTitle: "د کارونې شمېرنه (Google Analytics)",
  analyticsOn: "روښانه", analyticsOff: "بند",
  analyticsHint: "یوازې د پرانیستل شویو پاڼو شمېرنه، پرته له نوم او برېښنالیک. هر وخت یې بدلولی شې.",
  ageQ: "څو کلن یې؟",
  ages: { u13: "له ۱۳ کلونو کم", "13-15": "له ۱۳ تر ۱۵ کلونو", "16+": "۱۶ کلن یا زیات" },
  ageWhy: "دا یوازې ځکه پوښتو چې برفي ستا عمر ته مناسب وي. دقیق عمر یا د زیږون نېټه نه پوښتو.",
  parentTitle: "یو مشر دې درسره وي",
  parentBody: "که له ۱۳ کلونو کم یې، پلار، مور یا سرپرست دې باید د برفي د کارونې شرطونه او د محرمیت تګلاره ولولي، ومني او د حساب په جوړولو کې درسره مرسته وکړي. د بشپړ نوم پر ځای یو لقب ولیکه.",
  parentCheck: "زه د دې زده‌کوونکي پلار، مور یا سرپرست یم او د کارونې شرطونه او د محرمیت تګلاره منم.",
  teenNote: "هغه نوم چې ته یې لیکې په لیګ کې نورو ته ښکاري. ښه دا ده چې لقب ولیکې، نه بشپړ نوم.",
  agreeBefore: "د برفي له", agreeAnd: "او", agreeAfter: "سره موافق یم.",
  agreeAge: "۱۳ کلن یا زیات یم، یا مې پلار، مور یا سرپرست موافق دی.",
  gateNotice: "په دوام سره د برفي د کارونې شرطونه او د محرمیت تګلاره منې.",
};

const en: ComplianceText = {
  refundPolicy: "Refund Policy", cookiePolicy: "Cookie Policy",
  deleteOpen: "Delete my account and data",
  deleteTitle: "Delete your Barfi account?",
  deleteBody: "This can't be undone. All of this is erased for good:",
  deleteList: ["Your account and email address", "Your progress, XP, streaks and rewards", "Your profile, league, friends, posts and cheers", "Your Barfi tutor summaries and new words", "Any gems and Barfi Super time you have left"],
  deleteKeep: "No, keep my account",
  deleteConfirmLabel: "I understand my account and all my progress will be erased for good.",
  deleteConfirm: "Yes, delete for good",
  deleting: "Deleting…",
  deleted: "Your account and data were deleted.",
  deleteErrors: {
    missing: "Deleting from inside the app isn't switched on yet. Please write to barfi.support@gmail.com from your account's email and we will delete your account.",
    admin: "An admin account can't be deleted here. Ask to be removed as an admin first.",
    network: "You need to be online to delete your account.",
    other: "That didn't work. Please try again in a little while, or write to barfi.support@gmail.com.",
  },
  consentTitle: "Cookies in Barfi",
  consentBody: "Barfi keeps your progress and sign-in on this device so it can work (essential). If you allow it, Google Analytics also counts which screens are opened — never your name, email or anything you type. There are no ads.",
  consentAccept: "Allow",
  consentDecline: "No, essential only",
  analyticsTitle: "Usage statistics (Google Analytics)",
  analyticsOn: "On", analyticsOff: "Off",
  analyticsHint: "Only counts which screens are opened, without your name or email. Change it any time.",
  ageQ: "How old are you?",
  ages: { u13: "Under 13", "13-15": "13 to 15", "16+": "16 or older" },
  ageWhy: "We only ask so Barfi fits your age. We never ask for your exact age or birthday.",
  parentTitle: "Ask a grown-up to help",
  parentBody: "If you are under 13, a parent or guardian must read and agree to Barfi's Terms of Service and Privacy Policy and help you set up your account. Use a nickname instead of your full name.",
  parentCheck: "I am this learner's parent or guardian and I agree to the Terms of Service and Privacy Policy.",
  teenNote: "The name you type is shown to other learners in leagues. A nickname is better than your full name.",
  agreeBefore: "I agree to Barfi's", agreeAnd: "and", agreeAfter: ".",
  agreeAge: "I am 13 or older, or my parent or guardian agrees.",
  gateNotice: "By continuing, you agree to Barfi's Terms of Service and Privacy Policy.",
};

const TEXT: Record<ComplianceLang, ComplianceText> = { fa, ps, en };
export const COMPLIANCE_TEXT = TEXT;
export const complianceTextFor = (lang: string | null | undefined): ComplianceText => TEXT[(lang as ComplianceLang) in TEXT ? (lang as ComplianceLang) : "fa"];
export function useComplianceT(): ComplianceText { return complianceTextFor(useStore((s) => s.language)); }
