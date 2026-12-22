// The admin page's learner list and growth charts: the rows from admin_users(), the daily activity from
// admin_activity() (supabase/migrations/0012_admin_users.sql), and the pure helpers that search, filter, sort and
// bucket them. Everything below the two RPC calls is plain data work, so it is tested without a server.
import { callAdmin, type AdminResult } from "./admin";
import { norm } from "./text";
import { WEEK_START_DAY } from "./week";

export type Plan = "free" | "plus";
export interface AdminUser {
  id: string; email: string | null; display_name: string; username: string | null;
  plan: Plan; plus_until: string | null; level: number; total_xp: number; streak: number;
  created_at: string; last_sign_in_at: string | null; provider: string; lessons_30d: number; last_lesson: string | null;
}
export interface ActivityDay { day: string; learners: number }

export const adminUsers = (): Promise<AdminResult<AdminUser[]>> => callAdmin<AdminUser[]>("admin_users");
export const adminActivity = (days: number): Promise<AdminResult<ActivityDay[]>> => callAdmin<ActivityDay[]>("admin_activity", { p_days: days });

// ---------- the table ----------
export type JoinedWithin = "all" | "1d" | "7d" | "30d" | "90d";
export type Activity = "all" | "active7" | "active30" | "idle30" | "never";
export type SortKey = "created_at" | "last_sign_in_at" | "name" | "level" | "total_xp" | "streak" | "lessons_30d";
export interface UserFilter {
  q: string; plan: "all" | Plan; joined: JoinedWithin; activity: Activity; provider: string; // "all" or a provider
  sort: SortKey; desc: boolean;
}
export const DEFAULT_FILTER: UserFilter = { q: "", plan: "all", joined: "all", activity: "all", provider: "all", sort: "created_at", desc: true };

const DAY = 86_400_000;
const WITHIN: Record<Exclude<JoinedWithin, "all">, number> = { "1d": 1, "7d": 7, "30d": 30, "90d": 90 };

/** The name shown for a learner: their in-app name, then @username, then the email's local part. */
export const nameOf = (u: AdminUser) => u.display_name.trim() || (u.username ? `@${u.username}` : "") || (u.email ?? "").split("@")[0] || "—";

/** Days since the learner last finished a lesson (null when never), counted from `now`. */
export function daysSinceLesson(u: AdminUser, now = Date.now()): number | null {
  if (!u.last_lesson) return null;
  const t = Date.parse(`${u.last_lesson}T00:00:00Z`);
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / DAY));
}

export function matches(u: AdminUser, f: UserFilter, now = Date.now()): boolean {
  if (f.plan !== "all" && u.plan !== f.plan) return false;
  if (f.provider !== "all" && u.provider !== f.provider) return false;
  if (f.joined !== "all" && now - Date.parse(u.created_at) > WITHIN[f.joined] * DAY) return false;
  if (f.activity !== "all") {
    const d = daysSinceLesson(u, now);
    if (f.activity === "never" && d !== null) return false;
    if (f.activity === "active7" && (d === null || d >= 7)) return false;
    if (f.activity === "active30" && (d === null || d >= 30)) return false;
    if (f.activity === "idle30" && (d === null || d < 30)) return false;
  }
  const q = norm(f.q).replace(/^@/, "");
  if (q) {
    const hay = [u.display_name, u.username ?? "", u.email ?? ""].map(norm);
    if (!hay.some((h) => h.includes(q))) return false;
  }
  return true;
}

const sortValue = (u: AdminUser, k: SortKey): number | string => {
  switch (k) {
    case "name": return norm(nameOf(u));
    case "created_at": return Date.parse(u.created_at) || 0;
    case "last_sign_in_at": return u.last_sign_in_at ? Date.parse(u.last_sign_in_at) || 0 : -1;
    default: return u[k];
  }
};

/** Filter then sort (ties keep the newest sign-up first). Does not change the input. */
export function filterUsers(rows: readonly AdminUser[], f: UserFilter, now = Date.now()): AdminUser[] {
  const out = rows.filter((u) => matches(u, f, now));
  const dir = f.desc ? -1 : 1;
  return out.sort((a, b) => {
    const x = sortValue(a, f.sort), y = sortValue(b, f.sort);
    const c = typeof x === "string" && typeof y === "string" ? x.localeCompare(y, "fa") : (x as number) - (y as number);
    return c !== 0 ? c * dir : Date.parse(b.created_at) - Date.parse(a.created_at);
  });
}

/** How many learners the admin page lists before "Show all": the newest sign-ups only. */
export const NEWEST_SHOWN = 10;

/** The `n` newest sign-ups, newest first (ties by id so the order is stable). Does not change the input. */
export function newestUsers(rows: readonly AdminUser[], n = NEWEST_SHOWN): AdminUser[] {
  if (n <= 0) return [];
  return [...rows]
    .sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) || a.id.localeCompare(b.id))
    .slice(0, n);
}

export const providersOf = (rows: readonly AdminUser[]) => [...new Set(rows.map((u) => u.provider))].sort();
export const planCounts = (rows: readonly AdminUser[]) => ({
  free: rows.filter((u) => u.plan === "free").length, plus: rows.filter((u) => u.plan === "plus").length,
});

/** Rows as CSV (UTF-8 with a BOM so Excel shows Dari/Pashto names). */
export function toCsv(rows: readonly AdminUser[]): string {
  const cols: (keyof AdminUser)[] = ["display_name", "username", "email", "plan", "plus_until", "level", "total_xp", "streak",
    "lessons_30d", "last_lesson", "created_at", "last_sign_in_at", "provider"];
  const cell = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return "\uFEFF" + [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
}

// ---------- the charts ----------
export type Range = "30d" | "90d" | "365d" | "all";
export type Interval = "day" | "week" | "month";
export interface GrowthFilter { range: Range; interval: Interval; plan: "all" | Plan; provider: string }
export const DEFAULT_GROWTH: GrowthFilter = { range: "90d", interval: "week", plan: "all", provider: "all" };
export const RANGE_DAYS: Record<Exclude<Range, "all">, number> = { "30d": 30, "90d": 90, "365d": 365 };

export interface Bucket { start: string; signups: number; total: number; free: number; plus: number }

const iso = (d: Date) => d.toISOString().slice(0, 10);
/**
 * Charts count days in Kabul time (UTC+4:30 all year: Afghanistan has no daylight saving). A bucket is labelled by its
 * Kabul date, held in a Date at 00:00 UTC of that date so the rest of the chart code stays plain UTC arithmetic.
 */
export const KABUL_OFFSET_MS = 4.5 * 3_600_000;
const startOfDay = (t: number) => { const d = new Date(t + KABUL_OFFSET_MS); d.setUTCHours(0, 0, 0, 0); return d; };
/** The bucket a moment falls in (Kabul day): the day, the Saturday of its week (lib/week), or the 1st of its month. */
export function bucketStart(t: number, interval: Interval): Date {
  const d = startOfDay(t);
  if (interval === "week") d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() - WEEK_START_DAY + 7) % 7));
  if (interval === "month") d.setUTCDate(1);
  return d;
}
const next = (d: Date, interval: Interval) => {
  const n = new Date(d);
  if (interval === "day") n.setUTCDate(n.getUTCDate() + 1);
  else if (interval === "week") n.setUTCDate(n.getUTCDate() + 7);
  else n.setUTCMonth(n.getUTCMonth() + 1);
  return n;
};

/**
 * Sign-ups per bucket and the running total, for the learners that pass the plan and provider filters, from the
 * start of the range (or the first sign-up for "all") to `now`. Empty buckets are kept so the line has no gaps.
 */
export function growth(rows: readonly AdminUser[], f: GrowthFilter, now = Date.now()): Bucket[] {
  const keep = rows.filter((u) => (f.plan === "all" || u.plan === f.plan) && (f.provider === "all" || u.provider === f.provider));
  const times = keep.map((u) => Date.parse(u.created_at)).filter((t) => !Number.isNaN(t));
  const from = f.range === "all" ? (times.length ? Math.min(...times) : now) : now - (RANGE_DAYS[f.range] - 1) * DAY;
  const first = bucketStart(from, f.interval);
  const buckets: Bucket[] = [];
  const index = new Map<string, Bucket>();
  for (let d = first; d.getTime() <= now + KABUL_OFFSET_MS; d = next(d, f.interval)) {
    const b = { start: iso(d), signups: 0, total: 0, free: 0, plus: 0 };
    buckets.push(b); index.set(b.start, b);
    if (buckets.length > 800) break;
  }
  let before = 0;
  keep.forEach((u) => {
    const t = Date.parse(u.created_at);
    if (Number.isNaN(t)) return;
    if (t + KABUL_OFFSET_MS < first.getTime()) { before++; return; }
    const b = index.get(iso(bucketStart(t, f.interval)));
    if (!b) return;
    b.signups++; b[u.plan]++;
  });
  let run = before;
  buckets.forEach((b) => { run += b.signups; b.total = run; });
  return buckets;
}

/** Daily active learners grouped into the same buckets: the average per day in each bucket, rounded. */
export function activeByBucket(days: readonly ActivityDay[], interval: Interval): { start: string; learners: number }[] {
  const groups = new Map<string, number[]>();
  days.forEach((d) => {
    const t = Date.parse(`${d.day}T00:00:00Z`);
    if (Number.isNaN(t)) return;
    const k = iso(bucketStart(t, interval));
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(d.learners);
  });
  return [...groups].map(([start, v]) => ({ start, learners: Math.round(v.reduce((a, b) => a + b, 0) / v.length) }));
}

/** How many days of activity a range needs (the server caps it at 730). */
export const activityDays = (f: GrowthFilter, rows: readonly AdminUser[], now = Date.now()) => {
  if (f.range !== "all") return RANGE_DAYS[f.range];
  const t = rows.map((u) => Date.parse(u.created_at)).filter((x) => !Number.isNaN(x));
  return Math.min(730, Math.max(1, Math.ceil((now - (t.length ? Math.min(...t) : now)) / DAY) + 1));
};
