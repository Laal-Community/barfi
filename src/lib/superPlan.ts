// Barfi Super (سوپر برفی) in the app: ONE status, read from the server (public.my_super → public.barfi_super_until,
// supabase/migrations/0020_super_barfi.sql), which is also what the tutor's server limits use. It covers Super an admin
// added (gift or paid, honouring its end date) and Super bought in the app. While it lasts, energy is unlimited
// (store.plusOf) and the tutor has the Super limits with no counter shown. Nothing here is payment code.
import { useStore } from "../store";
import { getSupabase } from "./supabase";
import { useCloud } from "./supabase";
import { plusActive } from "./energy";
import { now as clockNow } from "./clock";

/** The owner's number for buying Super with mobile credit (and its WhatsApp chat). The ONE place it lives. */
export const SUPER_CONTACT_PHONE = "+93787356841";
export const SUPER_CONTACT_PHONE_DISPLAY = "+93 787 356 841";
export const SUPER_WHATSAPP_URL = `https://wa.me/${SUPER_CONTACT_PHONE.replace(/\D/g, "")}`;
/** Learners in Iran arrange Super on WhatsApp with this number instead. */
export const SUPER_IRAN_PHONE = "+989224003487";
export const SUPER_IRAN_PHONE_DISPLAY = "+98 922 4003 487";
export const SUPER_IRAN_WHATSAPP_URL = `https://wa.me/${SUPER_IRAN_PHONE.replace(/\D/g, "")}`;
/** Learners in Iran pay card to card (کارت به کارت) to this bank card, then send the receipt on WhatsApp. */
export const SUPER_IRAN_CARD = "6277601132256486";
export const SUPER_IRAN_CARD_HOLDER = "همایون محمدی";
/** Iran price in toman: the regular price (shown struck through) and the special-offer price. */
export const SUPER_IRAN_PRICE_OLD_TOMAN = 441144;
export const SUPER_IRAN_PRICE_TOMAN = 399000;
/** Barfi's support email. */
export const SUPPORT_EMAIL = "barfi.support@gmail.com";
/** Barfi Super's price in AFN for 30 days (lib/superPrice.ts, the one place it lives; also HesabPay's price). */
export { SUPER_PRICE_AFN } from "./superPrice";
/** HesabPay for Super is shown as "Coming soon" (disabled) until the owner turns it on here. */
export const SUPER_HESABPAY_READY = false;

/** End of the learner's Super (ms; 0 = none), from both the server's answer and Super bought in the app. */
export const superUntilOf = (s: { paid?: { plusUntil?: number }; superUntil?: number }) => Math.max(s.paid?.plusUntil ?? 0, s.superUntil ?? 0);
/** Is the learner Super right now (server-trusted clock)? */
export const isSuperState = (s: { paid?: { plusUntil?: number }; superUntil?: number }, now = clockNow()) => plusActive(superUntilOf(s), now);
export const isSuper = (now = clockNow()) => isSuperState(useStore.getState(), now);
export function useIsSuper(): boolean { return useStore((s) => isSuperState(s)); }

/**
 * Ads: the app has none. If ads are ever added, EVERY ad slot must check this first: Super users never see ads.
 * (Not shown as a Super benefit while there are no ads.)
 */
export const adsEnabled = (now = clockNow()) => !isSuper(now);

/** Store the server's answer. `null` = not Super. 253402300799000 (9999-12-31) = no end date. */
export function applySuperUntil(until: number | null | undefined) {
  const v = Number.isFinite(Number(until)) && Number(until) > 0 ? Number(until) : 0;
  if (useStore.getState().superUntil !== v) useStore.getState().setSuperUntil(v);
}

/** A tutor answer's plan (api/tutor.ts publicQuota): Super carries its end date; free means no Super. */
export function applyTutorPlan(q: { plan?: string; superUntil?: number | null } | null | undefined) {
  if (!q || (q.plan !== "super" && q.plan !== "free")) return;
  if (q.plan === "super") applySuperUntil(q.superUntil ?? 253402300799000);
  else if (useStore.getState().superUntil > clockNow()) applySuperUntil(0); // the server says free now (expired or removed)
  if (q.plan === "free") useStore.getState().stripSuper();
}

/** Read the signed-in learner's Super from the server. Before migration 0020 (or offline) keeps what we had. */
export async function refreshSuper(): Promise<void> {
  const sb = await getSupabase(), user = useCloud.getState().user;
  if (!sb || !user) { applySuperUntil(0); return; }
  try {
    const { data, error } = await sb.rpc("my_super");
    if (error || !data) return;
    applySuperUntil((data as { until?: number | null }).until ?? 0);
    // A definite answer: Super-only looks come off when Super has ended (lib/superPerks.ts).
    useStore.getState().stripSuper();
  } catch { /* offline: keep what we had */ }
}
