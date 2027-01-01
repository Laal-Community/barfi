// Discount codes on the Buy page (public.discount_check / discount_apply, supabase/migrations/0025). The server is the
// only judge of a code and its price; this file only asks it and reads the answer. Before migration 0025, offline or
// signed out, a code can't be used and the regular price stands.
import { getSupabase, useCloud } from "./supabase";
import type { DiscountReason } from "../i18n/plans";

export type PlanId = "super" | "plus";
export type GrantUnit = "days" | "months" | "forever";
export type DiscountQuote =
  | {
      ok: true; code: string; plan: PlanId; kind: "percent" | "amount"; value: number; list: number; discount: number; final: number;
      /** 0026: how long the plan lasts with this code (null: the plan's usual length). */
      grant?: { unit: GrantUnit; count: number | null } | null;
      /** 0026: a free code with a length switched the plan on at once, until this time (ms; 253402300799000 = no end). */
      granted?: { until: number } | null;
    }
  | { ok: false; reason: DiscountReason };

/** A code as the server stores it: upper case, no spaces. "" when it can't be one. */
export function normCode(input: string): string {
  const c = input.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/\s+/g, "").toUpperCase();
  return /^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(c) ? c : "";
}

const REASONS: readonly DiscountReason[] = ["bad_plan", "not_found", "inactive", "expired", "wrong_plan", "used_up", "already_used"];
/** Read the server's answer. Never trusts a price that would be below 0 or above the list price. */
export function readQuote(data: unknown, plan: PlanId): DiscountQuote {
  const d = (data ?? {}) as Record<string, unknown>;
  if (d.ok !== true) {
    const r = typeof d.reason === "string" && (REASONS as readonly string[]).includes(d.reason) ? (d.reason as DiscountReason) : "not_found";
    return { ok: false, reason: r };
  }
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : NaN);
  const list = n(d.list), discount = n(d.discount), final = n(d.final);
  if (![list, discount, final].every(Number.isFinite) || final < 0 || final > list) return { ok: false, reason: "not_found" };
  const gc = n(d.grant_count);
  const grant: { unit: GrantUnit; count: number | null } | null = d.grant_unit === "forever" ? { unit: "forever", count: null }
    : (d.grant_unit === "days" || d.grant_unit === "months") && Number.isInteger(gc) && gc > 0 ? { unit: d.grant_unit, count: gc } : null;
  const until = n(d.until);
  const granted = d.granted === true && final === 0 && Number.isFinite(until) && until > 0 ? { until } : null;
  return { ok: true, code: String(d.code ?? ""), plan, kind: d.kind === "amount" ? "amount" : "percent", value: n(d.value), list, discount, final: Math.max(0, final), grant, granted };
}

type Rpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>;
const missing = (e: { code?: string; message?: string }) => e.code === "PGRST202" || e.code === "42883" || /could not find the function|schema cache/i.test(e.message ?? "");

async function appRpc(): Promise<Rpc | null> {
  const sb = await getSupabase();
  if (!sb || !useCloud.getState().user) return null;
  return (fn, args) => sb.rpc(fn, args);
}

/** Apply a code for a plan (recorded on the server as this learner's code until the plan is activated). */
export async function applyDiscount(code: string, plan: PlanId, rpc?: Rpc | null): Promise<DiscountQuote> {
  const c = normCode(code);
  if (!c) return { ok: false, reason: "not_found" };
  const call = rpc === undefined ? await appRpc() : rpc;
  if (!call) return { ok: false, reason: "sign-in" };
  try {
    const { data, error } = await call("discount_apply", { p_code: c, p_plan: plan });
    if (error) return { ok: false, reason: missing(error) ? "missing" : error.code === "42501" ? "sign-in" : "offline" };
    return readQuote(data, plan);
  } catch { return { ok: false, reason: "offline" }; }
}

/** The WhatsApp link with the purchase message filled in (plan, account email, code and price). */
export const whatsappWithText = (base: string, text: string) => `${base}?text=${encodeURIComponent(text)}`;
