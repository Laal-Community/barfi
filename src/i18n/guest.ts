// Text for offline guest mode (lib/guest, components/GuestPrompt), in Dari, Pashto and English like i18n/extra.ts.
import { useStore } from "../store";
import type { ExtraLang } from "./extra";

export interface GuestText {
  /** Title of the sign-in sheet offered when a guest is back online. */
  onlineTitle: string;
  /** Why to sign in now. */
  onlineBody: string;
  /** Close the sheet for now. */
  later: string;
  /** On the profile's account card while using Barfi as a guest. */
  guestNote: string;
  /** Button on the sign-in welcome screen: use Barfi without an account. */
  continueGuest: string;
  /** After the first lesson tried without an account (lib/guest trial): the required sign-up sheet. */
  trialTitle: string; trialBody: string;
}

const GUEST: Record<ExtraLang, GuestText> = {
  fa: {
    onlineTitle: "حالا به انترنت وصل هستی",
    onlineBody: "وارد حسابت شو یا یک حساب بساز تا پیشرفتت ذخیره شود. هر چه بدون انترنت یاد گرفتی به حسابت اضافه می‌شود.",
    later: "بعداً",
    guestNote: "بدون حساب (مهمان): پیشرفتت فعلاً فقط روی همین دستگاه است.",
    continueGuest: "ادامه به عنوان مهمان",
    trialTitle: "آفرین! اولین درست تمام شد 🎉", trialBody: "یک حساب بساز یا وارد شو تا پیشرفتت، امتیازها و روزهای پیاپی‌ات ذخیره شود و ادامه بدهی.",
  },
  ps: {
    onlineTitle: "اوس انټرنېټ ته وصل یې",
    onlineBody: "خپل حساب ته ننوځه یا نوی حساب جوړ کړه، څو پرمختګ دې خوندي شي. هر څه چې دې له انټرنېټ پرته زده کړي، وروسته به دې حساب ته ورزیات شي.",
    later: "وروسته",
    guestNote: "له حساب پرته (مېلمه): پرمختګ دې اوس یوازې په همدې وسیله دی.",
    // TODO native review (Pashto)
    continueGuest: "د مېلمه په توګه دوام ورکړه",
    trialTitle: "آفرین! لومړی درس دې پای ته ورساوه 🎉", trialBody: "حساب جوړ کړه یا ننوځه، څو پرمختګ، امتیازونه او پرله‌پسې ورځې دې خوندي شي او دوام ورکړې.",
  },
  en: {
    onlineTitle: "You're online now",
    onlineBody: "Sign in or create an account to keep your progress. Everything you learned offline will be added to your account.",
    later: "Later",
    guestNote: "Guest (no account): your progress is only on this device for now.",
    continueGuest: "Continue as guest",
    trialTitle: "Well done! Your first lesson is finished 🎉", trialBody: "Create an account or sign in to keep your progress, XP and streak, and carry on.",
  },
};

export const guestTextFor = (lang: string | null | undefined): GuestText => GUEST[(lang as ExtraLang) in GUEST ? (lang as ExtraLang) : "fa"];
export function useGuestT(): GuestText { return guestTextFor(useStore((s) => s.language)); }
