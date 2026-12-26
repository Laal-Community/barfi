// The admin page's sales reports: one call to admin_sales(p_days) (supabase/migrations/0013_admin_sales.sql), and the
// pure helpers that pick a series, sum it up and write the CSV. Read-only: nothing here touches the payment flow.
import { callAdmin, type AdminResult } from "./admin";
import { weekStart } from "./week";

export type PurchaseStatus = "paid" | "pending" | "review" | "failed";
export interface SalesPoint { start: string; revenue: number; count: number }
export interface SalesProduct { product: string; count: number; revenue: number }
export interface SalesPurchase {
  id: string; email: string | null; product: string; status: PurchaseStatus; amount_afn: number; paid_amount: number | null;
  transaction_id: string | null; created_at: string; paid_at: string | null;
}
export interface SalesReport {
  days: number; since: string; at: string;
  all_time: { count: number; paid: number; revenue: number; buyers: number };
  totals: { count: number; paid: number; revenue: number; buyers: number; average: number };
  by_status: { status: PurchaseStatus; count: number; amount: number }[];
  daily: SalesPoint[]; weekly: SalesPoint[]; monthly: SalesPoint[];
  top_products: SalesProduct[];
  recent: SalesPurchase[];
}

export type SalesRange = "7d" | "30d" | "90d" | "365d";
export const SALES_RANGE_DAYS: Record<SalesRange, number> = { "7d": 7, "30d": 30, "90d": 90, "365d": 365 };
export type SalesInterval = "day" | "week" | "month";

/**
 * The sales report for the last `days` days (the server keeps it between 1 and 730). Where public.purchases does not
 * exist (0003_payments.sql never run in that project, so nothing was ever sold) admin_sales fails with 42P01: that
 * is shown as the empty "no sales yet" report, not as an error.
 */
export const adminSales = (days: number): Promise<AdminResult<SalesReport>> =>
  callAdmin<unknown>("admin_sales", { p_days: days }, () => ({ days })).then((r) => (r.ok ? { ok: true, data: normalizeSales(r.data) } : r));

const num = (v: unknown) => { const n = typeof v === "number" ? v : Number(v); return Number.isFinite(n) ? n : 0; };
const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v : v === null || v === undefined ? "" : String(v));
const point = (p: Record<string, unknown>): SalesPoint => ({ start: str(p.start).slice(0, 10), revenue: num(p.revenue), count: num(p.count) });

/** Numbers as numbers (Postgres numeric can arrive as strings) and every list present, whatever the server sent. */
export function normalizeSales(raw: unknown): SalesReport {
  const r = (raw ?? {}) as Record<string, unknown>;
  const o = (v: unknown) => (v ?? {}) as Record<string, unknown>;
  const at = o(r.all_time), t = o(r.totals);
  return {
    days: num(r.days), since: str(r.since), at: str(r.at),
    all_time: { count: num(at.count), paid: num(at.paid), revenue: num(at.revenue), buyers: num(at.buyers) },
    totals: { count: num(t.count), paid: num(t.paid), revenue: num(t.revenue), buyers: num(t.buyers), average: num(t.average) },
    by_status: arr(r.by_status).map((s) => ({ status: str(s.status) as PurchaseStatus, count: num(s.count), amount: num(s.amount) })),
    daily: arr(r.daily).map(point), weekly: arr(r.weekly).map(point), monthly: arr(r.monthly).map(point),
    top_products: arr(r.top_products).map((p) => ({ product: str(p.product), count: num(p.count), revenue: num(p.revenue) })),
    recent: arr(r.recent).map((p) => ({
      id: str(p.id), email: p.email ? str(p.email) : null, product: str(p.product), status: str(p.status) as PurchaseStatus,
      amount_afn: num(p.amount_afn), paid_amount: p.paid_amount === null || p.paid_amount === undefined ? null : num(p.paid_amount),
      transaction_id: p.transaction_id ? str(p.transaction_id) : null, created_at: str(p.created_at), paid_at: p.paid_at ? str(p.paid_at) : null,
    })),
  };
}

/** True when nothing was ever bought: the page shows a friendly empty state instead of empty charts. */
export const noSalesYet = (r: SalesReport) => r.all_time.count === 0;

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
/** The Saturday of a date's week (Barfi's week runs Saturday to Friday, lib/week), or the 1st of its month. */
function bucketOf(day: string, interval: Exclude<SalesInterval, "day">): string {
  if (interval === "week") return weekStart(day);
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(1);
  return iso(d);
}

/**
 * Revenue for the chart, oldest first with no gaps: every day of the range, or every week or month that the range
 * touches (built from the daily series, so quiet weeks and months show as zero). The server's weekly and monthly
 * lists are kept for other readers; the daily one already has every day.
 */
export function salesSeries(r: SalesReport, interval: SalesInterval): SalesPoint[] {
  const days = [...r.daily].sort((a, b) => a.start.localeCompare(b.start));
  if (interval === "day") return days;
  const out = new Map<string, SalesPoint>();
  for (const d of days) {
    const k = bucketOf(d.start, interval);
    const b = out.get(k) ?? out.set(k, { start: k, revenue: 0, count: 0 }).get(k)!;
    b.revenue += d.revenue; b.count += d.count;
  }
  return [...out.values()];
}

/** Number of days a range covers between two ISO dates, inclusive (for labels). */
export const daysBetween = (from: string, to: string) => Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1);

/** How many purchases have a status, from by_status (0 when absent). */
export const statusCount = (r: SalesReport, s: PurchaseStatus) => r.by_status.find((x) => x.status === s)?.count ?? 0;

/** The latest purchases as CSV (UTF-8 with a BOM so Excel shows Dari/Pashto text), like the learners table's. */
export function salesCsv(rows: readonly SalesPurchase[]): string {
  const cols: (keyof SalesPurchase)[] = ["created_at", "paid_at", "email", "product", "status", "amount_afn", "paid_amount", "transaction_id", "id"];
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    // Spreadsheet formula injection: a cell starting with = + - @ is read as a formula.
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
}
