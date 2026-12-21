// Strings for the admin page's Sales and Errors tabs (v0.18.0) and the screen shown when the app crashes, in Dari,
// Pashto and English. The Pashto strings are new: to be checked by a native speaker.
import { useStore } from "../store";

export type OpsLang = "fa" | "ps" | "en";

const OPS = {
  fa: {
    sales: {
      tab: "فروش", title: "گزارش فروش",
      range: "بازه", range7: "۷ روز", range30: "۳۰ روز", range90: "۹۰ روز", range365: "یک سال",
      interval: "گام", day: "روزانه", week: "هفتگی", month: "ماهانه",
      revenue: "درآمد (پرداخت‌شده)", paid: "خرید پرداخت‌شده", buyers: "خریداران", average: "میانگین هر خرید",
      pending: "در انتظار", failed: "ناموفق", review: "نیازمند بررسی", started: "پرداخت آغازشده",
      allTime: (amount: string, n: string) => `از آغاز: ${amount} از ${n} خرید`,
      chartRevenue: "درآمد", chartCount: "تعداد خرید",
      topProducts: "پرفروش‌ترین‌ها", recent: "تازه‌ترین خریدها", exportCsv: "دریافت CSV",
      colDate: "تاریخ", colBuyer: "خریدار", colProduct: "محصول", colStatus: "وضعیت", colAmount: "مبلغ", colTransaction: "شمارهٔ تراکنش",
      status: { paid: "پرداخت شد", pending: "در انتظار", review: "بررسی", failed: "ناموفق" } as Record<string, string>,
      products: { gems100: "۱۰۰ الماس", plus30: "برفی پلاس (۳۰ روز)" } as Record<string, string>,
      afn: (n: string) => `${n} افغانی`,
      count: (n: string) => `${n} خرید`,
      emptyTitle: "هنوز فروشی نبوده",
      emptyBody: "وقتی یادگیرنده‌ها الماس یا برفی پلاس بخرند، درآمد، خریدها و پرفروش‌ترین‌ها این‌جا دیده می‌شوند.",
      noneInRange: "در این بازه خریدی نبوده.",
      missing: "گزارش فروش هنوز روی سرور نصب نشده. فایل supabase/migrations/0013_admin_sales.sql را در SQL Editor پروژهٔ Supabase اجرا کن (run migration 0013).",
    },
    errors: {
      tab: "خطاها", title: "خطاهای برنامه",
      range: "بازه", range1: "۲۴ ساعت", range7: "۷ روز", range30: "۳۰ روز",
      count: "تعداد", lastSeen: "آخرین بار", firstSeen: "اولین بار", route: "صفحه", version: "نسخه", platform: "سکو", users: "کاربر",
      times: (n: string) => `${n} بار`, usersN: (n: string) => `${n} کاربر`, showStack: "جزئیات (stack)",
      total: (groups: string, n: string) => `${groups} خطای جدا، روی هم ${n} بار`,
      empty: "در این بازه خطایی گزارش نشده. 🎉",
      missing: "ثبت خطا هنوز روی سرور نصب نشده. فایل supabase/migrations/0014_client_errors.sql را در SQL Editor پروژهٔ Supabase اجرا کن (run migration 0014).",
    },
    crash: {
      title: "ببخشید، چیزی خراب شد",
      body: "برفی به یک مشکل خورد. پیشرفتت ذخیره است؛ برنامه را دوباره باز کن.",
      reload: "دوباره باز کن",
    },
  },
  // Pashto: new strings, to be checked by a native speaker.
  ps: {
    sales: {
      tab: "پلور", title: "د پلور راپور",
      range: "موده", range7: "۷ ورځې", range30: "۳۰ ورځې", range90: "۹۰ ورځې", range365: "یو کال",
      interval: "ګام", day: "ورځنی", week: "اوونیز", month: "میاشتنی",
      revenue: "عاید (ورکړل شوی)", paid: "ورکړل شوي پېرودونه", buyers: "پېرودونکي", average: "د هر پېرود منځنی",
      pending: "په تمه", failed: "ناکام", review: "کتنې ته اړتیا", started: "پیل شوې ورکړې",
      allTime: (amount: string, n: string) => `له پیله: ${amount} له ${n} پېرودونو`,
      chartRevenue: "عاید", chartCount: "د پېرودونو شمېر",
      topProducts: "تر ټولو پلورل شوي", recent: "وروستي پېرودونه", exportCsv: "CSV ښکته کړه",
      colDate: "نېټه", colBuyer: "پېرودونکی", colProduct: "توکی", colStatus: "حالت", colAmount: "اندازه", colTransaction: "د راکړې ورکړې شمېره",
      status: { paid: "ورکړل شو", pending: "په تمه", review: "کتنه", failed: "ناکام" } as Record<string, string>,
      products: { gems100: "۱۰۰ الماس", plus30: "برفي پلس (۳۰ ورځې)" } as Record<string, string>,
      afn: (n: string) => `${n} افغانۍ`,
      count: (n: string) => `${n} پېرودونه`,
      emptyTitle: "تر اوسه هېڅ پلور نه دی شوی",
      emptyBody: "کله چې زده‌کوونکي الماس یا برفي پلس واخلي، عاید، پېرودونه او تر ټولو پلورل شوي توکي به دلته ښکاري.",
      noneInRange: "په دې موده کې هېڅ پېرود نه دی شوی.",
      missing: "د پلور راپور لا په سرور نه دی لګول شوی. د supabase/migrations/0013_admin_sales.sql فایل د Supabase پروژې په SQL Editor کې وچلوه (run migration 0013).",
    },
    errors: {
      tab: "تېروتنې", title: "د اپ تېروتنې",
      range: "موده", range1: "۲۴ ساعته", range7: "۷ ورځې", range30: "۳۰ ورځې",
      count: "شمېر", lastSeen: "وروستی ځل", firstSeen: "لومړی ځل", route: "پاڼه", version: "نسخه", platform: "سکو", users: "کارن",
      times: (n: string) => `${n} ځله`, usersN: (n: string) => `${n} کارنان`, showStack: "جزئیات (stack)",
      total: (groups: string, n: string) => `${groups} بېلې تېروتنې، ټولټال ${n} ځله`,
      empty: "په دې موده کې هېڅ تېروتنه نه ده راپور شوې. 🎉",
      missing: "د تېروتنو ثبت لا په سرور نه دی لګول شوی. د supabase/migrations/0014_client_errors.sql فایل د Supabase پروژې په SQL Editor کې وچلوه (run migration 0014).",
    },
    crash: {
      title: "بښنه غواړو، یو څه خراب شول",
      body: "برفي له یوې ستونزې سره مخ شو. ستا پرمختګ خوندي دی؛ اپ بیا پرانیزه.",
      reload: "بیا یې پرانیزه",
    },
  },
  en: {
    sales: {
      tab: "Sales", title: "Sales report",
      range: "Range", range7: "7 days", range30: "30 days", range90: "90 days", range365: "1 year",
      interval: "Step", day: "Daily", week: "Weekly", month: "Monthly",
      revenue: "Revenue (paid)", paid: "Paid purchases", buyers: "Buyers", average: "Average purchase",
      pending: "Pending", failed: "Failed", review: "Needs review", started: "Checkouts started",
      allTime: (amount: string, n: string) => `All time: ${amount} from ${n} purchases`,
      chartRevenue: "Revenue", chartCount: "Purchases",
      topProducts: "Top products", recent: "Latest purchases", exportCsv: "Download CSV",
      colDate: "Date", colBuyer: "Buyer", colProduct: "Product", colStatus: "Status", colAmount: "Amount", colTransaction: "Transaction",
      status: { paid: "Paid", pending: "Pending", review: "Review", failed: "Failed" } as Record<string, string>,
      products: { gems100: "100 gems", plus30: "Barfi Plus (30 days)" } as Record<string, string>,
      afn: (n: string) => `${n} AFN`,
      count: (n: string) => `${n} purchases`,
      emptyTitle: "No sales yet",
      emptyBody: "When learners buy gems or Barfi Plus, revenue, purchases and top products show up here.",
      noneInRange: "No purchases in this range.",
      missing: "Sales reports aren't set up on the server yet. Run supabase/migrations/0013_admin_sales.sql in the Supabase SQL editor (run migration 0013).",
    },
    errors: {
      tab: "Errors", title: "App errors",
      range: "Range", range1: "24 hours", range7: "7 days", range30: "30 days",
      count: "Count", lastSeen: "Last seen", firstSeen: "First seen", route: "Page", version: "Version", platform: "Platform", users: "Users",
      times: (n: string) => `${n}×`, usersN: (n: string) => `${n} users`, showStack: "Details (stack)",
      total: (groups: string, n: string) => `${groups} distinct errors, ${n} in all`,
      empty: "No errors reported in this range. 🎉",
      missing: "Error logging isn't set up on the server yet. Run supabase/migrations/0014_client_errors.sql in the Supabase SQL editor (run migration 0014).",
    },
    crash: {
      title: "Sorry, something broke",
      body: "Barfi ran into a problem. Your progress is saved; open the app again.",
      reload: "Open again",
    },
  },
};

export type OpsText = (typeof OPS)["en"];
export const OPS_TEXT: Record<OpsLang, OpsText> = OPS;
export const opsFor = (lang: string | null | undefined): OpsText => OPS_TEXT[(lang as OpsLang) in OPS_TEXT ? (lang as OpsLang) : "fa"];
export function useOps(): OpsText { return opsFor(useStore((s) => s.language)); }
