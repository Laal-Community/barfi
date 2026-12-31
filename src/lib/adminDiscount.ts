// Admin › Discount codes: the codes and their stats (admin_discount_list), create/edit (admin_discount_save) and turn
// on/off (admin_discount_set_active), all in supabase/migrations/0025_barfi_plus_and_discount_codes.sql and checked with
// is_admin() on the server. Codes are never deleted, so their stats stay. Pure helpers are tested in adminDiscount.test.ts.
import { callAdmin, type AdminResult } from "./admin";
import { normCode } from "./discount";

export type CodeKind = "percent" | "amount";
export type CodePlan = "super" | "plus";
export interface CodeRow {
  code: string; kind: CodeKind; value: number; plans: CodePlan[]; max_uses: number | null; expires_at: string | null; active: boolean;
  note: string | null; created_by: string | null; created_at: string; updated_at: string;
  /** Paid uses, distinct paying learners, applied and waiting for payment. */
  uses: number; users: number; applied: number;
  /** AFN: total discount given and revenue after discount (paid uses only). */
  discount_total: number; revenue: number; last_used: string | null;
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export function normCodeRow(r: CodeRow): CodeRow {
  return {
    ...r, kind: r.kind === "amount" ? "amount" : "percent", value: num(r.value),
    plans: (Array.isArray(r.plans) ? r.plans : []).filter((p): p is CodePlan => p === "super" || p === "plus"),
    max_uses: r.max_uses == null ? null : num(r.max_uses), active: !!r.active,
    uses: num(r.uses), users: num(r.users), applied: num(r.applied), discount_total: num(r.discount_total), revenue: num(r.revenue),
  };
}

export const adminCodeList = (): Promise<AdminResult<CodeRow[]>> =>
  callAdmin<CodeRow[]>("admin_discount_list").then((r) => (r.ok ? { ok: true, data: (r.data ?? []).map(normCodeRow) } : r));

export interface CodeForm { code: string; kind: CodeKind; value: string; plans: CodePlan[]; maxUses: string; expires: string; active: boolean; note: string }
export const emptyCodeForm = (): CodeForm => ({ code: "", kind: "percent", value: "", plans: ["super", "plus"], maxUses: "", expires: "", active: true, note: "" });
export const formOf = (r: CodeRow): CodeForm => ({
  code: r.code, kind: r.kind, value: String(r.value), plans: [...r.plans], maxUses: r.max_uses == null ? "" : String(r.max_uses),
  expires: r.expires_at ? kabulDay(r.expires_at) : "", active: r.active, note: r.note ?? "",
});

const digits = (s: string) => s.trim().replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
/** The Asia/Kabul calendar day (yyyy-mm-dd) of an ISO time. */
export const kabulDay = (iso: string) => new Date(Date.parse(iso) + 4.5 * 3600_000).toISOString().slice(0, 10);

export type FormProblem = "badCode" | "badValue" | "choosePlan";
/** Check a form and turn it into the RPC's arguments. Expiry is the end of that day in Asia/Kabul. */
export function codeArgs(f: CodeForm): { ok: true; args: Record<string, unknown> } | { ok: false; problem: FormProblem } {
  const code = normCode(f.code);
  if (!code) return { ok: false, problem: "badCode" };
  const value = Number(digits(f.value));
  if (!Number.isFinite(value) || value <= 0 || (f.kind === "percent" && value > 100)) return { ok: false, problem: "badValue" };
  const plans = [...new Set(f.plans)].filter((p) => p === "super" || p === "plus");
  if (!plans.length) return { ok: false, problem: "choosePlan" };
  const maxRaw = digits(f.maxUses);
  const max = maxRaw ? Number(maxRaw) : null;
  if (max !== null && (!Number.isInteger(max) || max < 1)) return { ok: false, problem: "badValue" };
  const expires = /^\d{4}-\d{2}-\d{2}$/.test(f.expires) ? new Date(`${f.expires}T23:59:59+04:30`).toISOString() : null;
  return { ok: true, args: { p_code: code, p_kind: f.kind, p_value: value, p_plans: plans, p_max_uses: max, p_expires_at: expires, p_active: f.active, p_note: f.note.trim() || null } };
}

export const adminCodeSave = (args: Record<string, unknown>) => callAdmin<null>("admin_discount_save", args);
export const adminCodeSetActive = (code: string, active: boolean) => callAdmin<null>("admin_discount_set_active", { p_code: code, p_active: active });

/** Active, off, or expired right now. */
export const codeState = (r: Pick<CodeRow, "active" | "expires_at">, now = Date.now()): "on" | "off" | "expired" =>
  !r.active ? "off" : r.expires_at && Date.parse(r.expires_at) <= now ? "expired" : "on";
