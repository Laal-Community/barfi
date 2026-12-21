// The admin page's error list: admin_errors(p_days) (supabase/migrations/0014_client_errors.sql), grouped by error,
// most recent first, and small helpers for showing it.
import { callAdmin, type AdminResult } from "./admin";

export interface ErrorGroup {
  fingerprint: string; message: string; route: string | null; app_version: string | null;
  platform: "web" | "android" | "server"; source: string | null; stack: string | null;
  count: number; days: number; users: number; first_seen: string; last_seen: string;
}
export type ErrorRange = "1d" | "7d" | "30d";
export const ERROR_RANGE_DAYS: Record<ErrorRange, number> = { "1d": 1, "7d": 7, "30d": 30 };

export const adminErrors = (days: number): Promise<AdminResult<ErrorGroup[]>> =>
  callAdmin<ErrorGroup[]>("admin_errors", { p_days: days }).then((r) => (r.ok ? { ok: true, data: (r.data ?? []).map((g) => ({ ...g, count: Number(g.count) || 0 })) } : r));

/** How many errors there were in all, and how many distinct ones. */
export const errorTotals = (rows: readonly ErrorGroup[]) => ({ groups: rows.length, count: rows.reduce((a, g) => a + g.count, 0) });

/** The first line of a message, cut for a one-line title. */
export const headline = (message: string, max = 140) => {
  const line = message.split("\n")[0].trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
};
