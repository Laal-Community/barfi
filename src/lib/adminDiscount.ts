// Admin › Discount codes: the codes and their stats (admin_discount_list), create/edit (admin_discount_save) and turn
// on/off (admin_discount_set_active), all in supabase/migrations/0025_barfi_plus_and_discount_codes.sql and checked with
// is_admin() on the server. Codes are never deleted, so their stats stay. Pure helpers are tested in adminDiscount.test.ts.
// 0026 (supabase/migrations/0026_discount_code_durations.sql): each code can say how long the plan it gives lasts
// (days, months or no end); none (null) keeps the plan's usual length (30 days / what the admin picks).
import { callAdmin, type AdminResult } from "./admin";
import { normCode } from "./discount";

export type CodeKind = "percent" | "amount";
export type CodePlan = "super" | "plus";
/** How long the plan a code gives lasts (0026). null: the plan's usual length, as before 0026. */
export type GrantUnit = "days" | "months" | "forever";
export interface CodeRow {
  code: string; kind: CodeKind; value: number; plans: CodePlan[]; max_uses: number | null; expires_at: string | null; active: boolean;
  note: string | null; created_by: string | null; created_at: string; updated_at: string;
  /** Paid uses, distinct paying learners, applied and waiting for payment. */
  uses: number; users: number; applied: number;
  /** AFN: total discount given and revenue after discount (paid uses only). */
  discount_total: number; revenue: number; last_used: string | null;
  /** 0026; missing (undefined) on a server without it, which means the same as null. */
  grant_unit?: GrantUnit | null; grant_count?: number | null;
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export function normCodeRow(r: CodeRow): CodeRow {
  return {
    ...r, kind: r.kind === "amount" ? "amount" : "percent", value: num(r.value),
    plans: (Array.isArray(r.plans) ? r.plans : []).filter((p): p is CodePlan => p === "super" || p === "plus"),
    max_uses: r.max_uses == null ? null : num(r.max_uses), active: !!r.active,
    uses: num(r.uses), users: num(r.users), applied: num(r.applied), discount_total: num(r.discount_total), revenue: num(r.revenue),
    ...grantOf(r.grant_unit, r.grant_count),
  };
}

export const adminCodeList = (): Promise<AdminResult<CodeRow[]>> =>
  callAdmin<CodeRow[]>("admin_discount_list").then((r) => (r.ok ? { ok: true, data: (r.data ?? []).map(normCodeRow) } : r));

/** A server's grant_unit/grant_count read safely: anything odd is null (the plan's usual length). */
export function grantOf(unit: unknown, count: unknown): { grant_unit: GrantUnit | null; grant_count: number | null } {
  const n = Number(count);
  if (unit === "forever") return { grant_unit: "forever", grant_count: null };
  if (unit === "days" && Number.isInteger(n) && n >= 1 && n <= 3650) return { grant_unit: "days", grant_count: n };
  if (unit === "months" && Number.isInteger(n) && n >= 1 && n <= 120) return { grant_unit: "months", grant_count: n };
  return { grant_unit: null, grant_count: null };
}

/** lengthUnit + lengthCount: "days"/"months" with "" is the plan's usual length (null on the server). */
export interface CodeForm { code: string; kind: CodeKind; value: string; plans: CodePlan[]; maxUses: string; expires: string; active: boolean; note: string; lengthUnit: GrantUnit; lengthCount: string }
/** A new code gives 30 days unless the admin changes it. */
export const emptyCodeForm = (): CodeForm => ({ code: "", kind: "percent", value: "", plans: ["super", "plus"], maxUses: "", expires: "", active: true, note: "", lengthUnit: "days", lengthCount: "30" });
export const formOf = (r: CodeRow): CodeForm => ({
  code: r.code, kind: r.kind, value: String(r.value), plans: [...r.plans], maxUses: r.max_uses == null ? "" : String(r.max_uses),
  expires: r.expires_at ? kabulDay(r.expires_at) : "", active: r.active, note: r.note ?? "",
  lengthUnit: r.grant_unit ?? "days", lengthCount: r.grant_unit === "days" || r.grant_unit === "months" ? String(r.grant_count ?? "") : "",
});

const digits = (s: string) => s.trim().replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
/** The Asia/Kabul calendar day (yyyy-mm-dd) of an ISO time. */
export const kabulDay = (iso: string) => new Date(Date.parse(iso) + 4.5 * 3600_000).toISOString().slice(0, 10);

export type FormProblem = "badCode" | "badValue" | "choosePlan" | "badLength";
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
  let gu: GrantUnit | null = null, gc: number | null = null;
  if (f.lengthUnit === "forever") gu = "forever";
  else {
    const raw = digits(f.lengthCount);
    if (raw) {
      const n = Number(raw), top = f.lengthUnit === "months" ? 120 : 3650;
      if (!/^\d+$/.test(raw) || !Number.isInteger(n) || n < 1 || n > top) return { ok: false, problem: "badLength" };
      gu = f.lengthUnit === "months" ? "months" : "days"; gc = n;
    }
  }
  return { ok: true, args: { p_code: code, p_kind: f.kind, p_value: value, p_plans: plans, p_max_uses: max, p_expires_at: expires, p_active: f.active, p_note: f.note.trim() || null, p_grant_unit: gu, p_grant_count: gc } };
}

/**
 * Save a code. On a server without 0026 a code with the usual length is still saved (the 0025 function, without the
 * length arguments); one with a length answers "missing" so the admin is told to run 0026.
 */
export async function adminCodeSave(args: Record<string, unknown>): Promise<AdminResult<null>> {
  const r = await callAdmin<null>("admin_discount_save", args);
  if (!r.ok && r.error === "missing" && args.p_grant_unit == null && "p_grant_unit" in args) {
    const { p_grant_unit: _u, p_grant_count: _c, ...old } = args;
    void _u; void _c;
    const again = await callAdmin<null>("admin_discount_save", old);
    return again.ok ? again : r;
  }
  return r;
}

/** Is this code's price 0 for every plan it is for (so it is "N days free")? */
export function isFreeCode(r: Pick<CodeRow, "kind" | "value" | "plans">, prices: Record<CodePlan, number>): boolean {
  if (r.kind === "percent") return r.value >= 100;
  return r.plans.length > 0 && r.plans.every((p) => r.value >= prices[p]);
}
export const adminCodeSetActive = (code: string, active: boolean) => callAdmin<null>("admin_discount_set_active", { p_code: code, p_active: active });

/** Active, off, or expired right now. */
export const codeState = (r: Pick<CodeRow, "active" | "expires_at">, now = Date.now()): "on" | "off" | "expired" =>
  !r.active ? "off" : r.expires_at && Date.parse(r.expires_at) <= now ? "expired" : "on";
