// The admin page's data: sign-in stats and the list of admins, from Supabase RPCs (supabase/migrations/0005_admin.sql).
// The server decides who is an admin; the app only hides the entry point from everyone else.
import { getSupabase, useCloud } from "./supabase";

export interface AdminStats {
  total: number; new_24h: number; new_7d: number; active_24h: number; active_7d: number;
  recent: { email: string | null; created_at: string }[]; at: string;
}
export interface AdminRow { email: string; added_by: string | null; created_at: string }
/** "missing": the server has no such function yet (its migration has not been run). */
export type AdminError = "notadmin" | "last" | "invalid" | "missing" | "error";
export type AdminResult<T> = { ok: true; data: T } | { ok: false; error: AdminError };

type Err = { code?: string; message?: string } | null;
/** PostgREST answers PGRST202 (Postgres 42883) when the function does not exist, e.g. before its migration is run. */
export const isMissingFunction = (e: NonNullable<Err>) =>
  e.code === "PGRST202" || e.code === "42883" || /could not find the function|function .* does not exist/i.test(e.message ?? "");
export const problem = (e: NonNullable<Err>): AdminError =>
  isMissingFunction(e) ? "missing" : e.code === "42501" || /not an admin/i.test(e.message ?? "") ? "notadmin"
    : /last admin/i.test(e.message ?? "") ? "last"
      : e.code === "22023" || /invalid email/i.test(e.message ?? "") ? "invalid" : "error";

/** Postgres 42P01: a table the function reads does not exist (e.g. public.purchases where 0003 was never run). */
export const isMissingTable = (e: NonNullable<Err>) =>
  e.code === "42P01" || /relation .* does not exist/i.test(e.message ?? "");

/**
 * Calls an admin RPC. `onMissingTable`, when given, is the answer to use when the function exists but a table it
 * reads does not (instead of a failure): for reports, "nothing yet" is the truth there.
 */
export async function callAdmin<T>(fn: string, args?: Record<string, unknown>, onMissingTable?: () => T): Promise<AdminResult<T>> {
  try {
    const sb = await getSupabase();
    if (!sb || !useCloud.getState().user) return { ok: false, error: "notadmin" };
    const { data, error } = await sb.rpc(fn, args);
    if (error && onMissingTable && isMissingTable(error)) return { ok: true, data: onMissingTable() };
    if (error) return { ok: false, error: problem(error) };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: "error" };
  }
}

/** True only when the server says the signed-in learner is an admin (false on any problem). */
export async function isAdmin(): Promise<boolean> {
  const r = await callAdmin<boolean>("is_admin");
  return r.ok && r.data === true;
}
export const adminStats = () => callAdmin<AdminStats>("admin_stats");
export const adminList = () => callAdmin<AdminRow[]>("admin_list");
export const adminAdd = (email: string) => callAdmin<null>("admin_add", { email: email.trim().toLowerCase() });
export const adminRemove = (email: string) => callAdmin<null>("admin_remove", { email });
export const looksLikeEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim());
