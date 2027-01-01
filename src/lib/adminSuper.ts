// Admin › Super Barfi: the Super users list and its analytics, from admin_super_* RPCs
// (supabase/migrations/0020_super_barfi.sql). Writes go through those admin-checked functions with the admin's own
// sign-in (like every admin action), so no service key is needed. Pure helpers here are tested in adminSuper.test.ts.
import { callAdmin, type AdminResult } from "./admin";

export type SuperKind = "gift" | "paid";
export type GrantPlan = "super" | "plus";
export interface SuperRow {
  /** Barfi Super or Barfi Plus (before migration 0025 every row is Super). */
  plan?: GrantPlan;
  email: string; source: "admin" | "app"; kind: SuperKind; amount_afn: number | null; note: string | null;
  until: string | null; added_by: string | null; created_at: string; updated_at: string; has_account: boolean;
}

export const adminSuperList = (): Promise<AdminResult<SuperRow[]>> => callAdmin<SuperRow[]>("admin_super_list").then((r) => (r.ok ? { ok: true, data: (r.data ?? []).map(normRow) } : r));
/**
 * Add or update a Super or Plus grant. A paid grant marks the learner's applied discount code as paid: the answer is then
 * {code, final} (0025). Before 0025 the plan is not sent (Super only), so the 5-argument function still answers.
 */
export const adminSuperAdd = (a: { email: string; kind: SuperKind; until: string | null; amount: number | null; note: string; plan?: GrantPlan }) =>
  callAdmin<{ code?: string; final?: number; grant_unit?: "days" | "months" | "forever" | null; grant_count?: number | null; until?: number | null } | null>("admin_super_add", {
    p_email: a.email.trim().toLowerCase(), p_kind: a.kind, p_until: a.until, p_amount: a.kind === "paid" ? a.amount : null, p_note: a.note.trim() || null,
    // Super is the server's default: not sending it keeps Super grants working on a server without 0025.
    ...(a.plan === "plus" ? { p_plan: "plus" } : {}),
  });
export const adminSuperExpire = (email: string) => callAdmin<null>("admin_super_expire", { p_email: email });
export const adminSuperRemove = (email: string) => callAdmin<null>("admin_super_remove", { p_email: email });

function normRow(r: SuperRow): SuperRow {
  return { ...r, plan: r.plan === "plus" ? "plus" : "super", kind: r.kind === "gift" ? "gift" : "paid", source: r.source === "app" ? "app" : "admin", amount_afn: r.amount_afn == null ? null : Number(r.amount_afn), has_account: !!r.has_account };
}

/** A date input's value (yyyy-mm-dd, the admin's day) → the end of that day in Asia/Kabul, as ISO; "" → null (no end). */
export function endOfKabulDay(day: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  return new Date(`${day}T23:59:59+04:30`).toISOString();
}

export type DurationUnit = "days" | "weeks" | "months";
/** The end of a Super grant that lasts `n` days/weeks/months from `now` (months are calendar months); null for a bad n. */
export function endAfter(n: number, unit: DurationUnit, now = Date.now()): string | null {
  if (!Number.isInteger(n) || n < 1 || n > 1200) return null;
  const d = new Date(now);
  if (unit === "months") {
    const day = d.getUTCDate();
    d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, last)); // 31 Jan + 1 month = 28/29 Feb
  } else d.setTime(now + n * (unit === "weeks" ? 7 : 1) * 86_400_000);
  return d.toISOString();
}
/** Digits typed in Dari/Pashto or English → a whole number (NaN when it isn't one). */
export const parseCount = (s: string) => (/^\s*[0-9۰-۹٠-٩]+\s*$/.test(s) ? Number(s.trim().replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))) : NaN);

export const isActive = (r: Pick<SuperRow, "until">, now = Date.now()) => r.until === null || Date.parse(r.until) > now;

export interface SuperFilter { kind: "all" | SuperKind; status: "all" | "active" | "expired"; q: string }
export function filterSuper(rows: readonly SuperRow[], f: SuperFilter, now = Date.now()): SuperRow[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((r) => (f.kind === "all" || r.kind === f.kind)
    && (f.status === "all" || (f.status === "active") === isActive(r, now))
    && (!q || r.email.includes(q)));
}

export interface SuperCounts { activeGift: number; activePaid: number; expiredGift: number; expiredPaid: number }
export function superCounts(rows: readonly SuperRow[], now = Date.now()): SuperCounts {
  const c: SuperCounts = { activeGift: 0, activePaid: 0, expiredGift: 0, expiredPaid: 0 };
  for (const r of rows) {
    const a = isActive(r, now);
    if (r.kind === "gift") a ? c.activeGift++ : c.expiredGift++;
    else a ? c.activePaid++ : c.expiredPaid++;
  }
  return c;
}

/** Super users added per month (Asia/Kabul months), the last `months` months, oldest first: free and paid. */
export function addedPerMonth(rows: readonly SuperRow[], months = 12, now = Date.now()): { start: string; gift: number; paid: number }[] {
  const kabul = (ms: number) => new Date(ms + 4.5 * 3600_000);
  const n = kabul(now);
  const out: { start: string; gift: number; paid: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() - i, 1));
    out.push({ start: d.toISOString().slice(0, 10), gift: 0, paid: 0 });
  }
  for (const r of rows) {
    const k = kabul(Date.parse(r.created_at));
    const key = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), 1)).toISOString().slice(0, 10);
    const b = out.find((x) => x.start === key);
    if (b) b[r.kind]++;
  }
  return out;
}
