// Barfi Super (سوپر برفی) in the app: ONE status, read from the server (public.my_super → public.barfi_super_until,
// supabase/migrations/0020_super_barfi.sql), which is also what the tutor's server limits use. It covers Super an admin
// added (gift or paid, honouring its end date) and Super bought in the app. While it lasts, energy is unlimited
// (store.plusOf) and the tutor has the Super limits with no counter shown. Nothing here is payment code.
import { useStore, barfiPlusOf, perksOf } from "../store";
import { getSupabase } from "./supabase";
import { useCloud } from "./supabase";
import { plusActive } from "./energy";
import { now as clockNow } from "./clock";

/** The owner's number for buying Super with mobile credit (and its WhatsApp chat). The ONE place it lives. */
export const SUPER_CONTACT_PHONE = "+93787356841";
export const SUPER_CONTACT_PHONE_DISPLAY = "+93 787 356 841";
export const SUPER_WHATSAPP_URL = `https://wa.me/${SUPER_CONTACT_PHONE.replace(/\D/g, "")}`;
/** The Iran option on the buy page (toman prices for Super and Plus, card to card). Owner: Iran stays open. */
export const SUPER_IRAN_OPEN = true;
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
/** Barfi Plus in Iran (owner, Jan 1 2027): regular 218,344 toman (struck through), special offer 199,000 toman. */
export const PLUS_IRAN_PRICE_OLD_TOMAN = 218344;
export const PLUS_IRAN_PRICE_TOMAN = 199000;
/** Barfi's support email. */
export const SUPPORT_EMAIL = "barfi.support@gmail.com";
/** Barfi Super's price in AFN for 30 days (lib/superPrice.ts, the one place it lives; also HesabPay's price). */
export { SUPER_PRICE_AFN, PLUS_PRICE_AFN } from "./superPrice";
/** HesabPay for Super is shown as "Coming soon" (disabled) until the owner turns it on here. */
export const SUPER_HESABPAY_READY = false;

/** End of the learner's Super (ms; 0 = none), from both the server's answer and Super bought in the app. */
export const superUntilOf = (s: { paid?: { plusUntil?: number }; superUntil?: number }) => Math.max(s.paid?.plusUntil ?? 0, s.superUntil ?? 0);
/** Is the learner Super right now (server-trusted clock)? */
export const isSuperState = (s: { paid?: { plusUntil?: number }; superUntil?: number }, now = clockNow()) => plusActive(superUntilOf(s), now);
export const isSuper = (now = clockNow()) => isSuperState(useStore.getState(), now);
export function useIsSuper(): boolean { return useStore((s) => isSuperState(s)); }

/** The learner's plan right now: "super", "plus" (Barfi Plus, never Super) or "free". */
export type Tier = "free" | "plus" | "super";
type TierState = { paid?: { userId: string | null; gems: number; plusUntil: number; checkedAt: number }; superUntil?: number; barfiPlusUntil?: number };
export const tierOf = (s: TierState, now = clockNow()): Tier => (isSuperState(s, now) ? "super" : barfiPlusOf(s, now) ? "plus" : "free");
export function useTier(): Tier { return useStore((s) => tierOf(s)); }
/**
 * The perks Super and Plus share: mistakes practice, unlimited jump exams, the Super scarf, frame and colour, and
 * certificate verification if it is ever limited to paying learners. NOT unlimited energy and NOT ad removal (Super only).
 */
export const hasPerks = (now = clockNow()) => perksOf(useStore.getState(), now);
export function useHasPerks(): boolean { return useStore((s) => perksOf(s)); }

/**
 * Ads: the app has none yet. If ads are ever added, EVERY ad slot must check this first: Super users never see ads.
 * Barfi Plus does NOT remove ads (owner, Dec 31 2026): Plus and free see them.
 */
export const adsEnabled = (now = clockNow()) => !isSuper(now);
export const adsEnabledFor = (tier: Tier) => tier !== "super";

/** Store the server's answer. `null` = not Super. 253402300799000 (9999-12-31) = no end date. */
export function applySuperUntil(until: number | null | undefined) {
  const v = Number.isFinite(Number(until)) && Number(until) > 0 ? Number(until) : 0;
  if (useStore.getState().superUntil !== v) useStore.getState().setSuperUntil(v);
}

/** Store the server's Barfi Plus end. `null` = no Plus. */
export function applyPlusUntil(until: number | null | undefined) {
  const v = Number.isFinite(Number(until)) && Number(until) > 0 ? Number(until) : 0;
  if (useStore.getState().barfiPlusUntil !== v) useStore.getState().setPlusUntil(v);
}

/** A tutor answer's plan (api/tutor.ts publicQuota): Super carries its end date, Plus its own; free means neither. */
export function applyTutorPlan(q: { plan?: string; superUntil?: number | null; plusUntil?: number | null } | null | undefined) {
  if (!q || (q.plan !== "super" && q.plan !== "free" && q.plan !== "plus")) return;
  if (q.plan === "super") applySuperUntil(q.superUntil ?? 253402300799000);
  else if (useStore.getState().superUntil > clockNow()) applySuperUntil(0); // the server says not Super now (expired or removed)
  if (q.plan === "plus") applyPlusUntil(q.plusUntil ?? 253402300799000);
  else if (q.plan === "free" && useStore.getState().barfiPlusUntil > clockNow()) applyPlusUntil(0);
  if (q.plan === "free") useStore.getState().stripSuper();
}

/** Read the signed-in learner's Super from the server. Before migration 0020 (or offline) keeps what we had. */
export async function refreshSuper(): Promise<void> {
  const sb = await getSupabase(), user = useCloud.getState().user;
  if (!sb || !user) { applySuperUntil(0); return; }
  try {
    const { data, error } = await sb.rpc("my_super");
    if (error || !data) return;
    const d = data as { until?: number | null; plus_until?: number | null; plan?: string };
    applySuperUntil(d.until ?? 0);
    // Before migration 0025 the answer has no plus_until: no Plus.
    applyPlusUntil(d.plus_until ?? 0);
    if (d.plan === "super" || d.plan === "plus") void claimPlanShields(sb);
    // A definite answer: Super-only looks come off when Super has ended (lib/superPerks.ts).
    useStore.getState().stripSuper();
  } catch { /* offline: keep what we had */ }
}

type Rpc = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> };
/**
 * The streak shields that come with a plan: 2 for each Super period, 1 for each Plus period (public.claim_plan_freezes,
 * 0025). The server records each grant once; the app adds each grant id once (store.addPlanShields). Returns the number
 * of shields added now. Before migration 0025 (or offline) nothing happens.
 */
export async function claimPlanShields(sb: Rpc): Promise<number> {
  try {
    const { data, error } = await sb.rpc("claim_plan_freezes");
    if (error || !Array.isArray(data)) return 0;
    const grants = data.flatMap((g) => {
      const r = g as { id?: unknown; freezes?: unknown; at?: unknown };
      return typeof r.id === "string" && Number.isFinite(Number(r.freezes)) ? [{ id: r.id, freezes: Number(r.freezes), at: Number(r.at) || clockNow() }] : [];
    });
    return useStore.getState().addPlanShields(grants);
  } catch { return 0; }
}
