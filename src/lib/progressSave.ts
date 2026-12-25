// One cloud save of progress, with as little coming back as possible (perf/sync-egress).
// public.save_progress (supabase/migrations/0018_save_progress.sql) answers only with what the server kept differently
// from what was sent (usually {}), instead of the whole progress blob. Until that migration is run, the older upsert
// that returns the whole blob is used, so nothing breaks either way.
import { SYNCED_KEYS, type SyncedProgress } from "../store";
import { canonical } from "./serverTime";

/** The parts of the Supabase client a save needs (kept small so tests can stand in for it). */
export interface SaveClient {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: DbError | null }>;
  from(table: string): {
    upsert(row: Record<string, unknown>): { select(cols: string): { maybeSingle(): PromiseLike<{ data: { data?: unknown } | null; error: DbError | null }> } };
  };
}
export interface DbError { code?: string; message?: string }

/** The function is not on the server (migration not run yet, or an older schema cache). */
export const missingFunction = (e: DbError | null | undefined) =>
  !!e && (e.code === "PGRST202" || e.code === "42883" || /could not find the function|does not exist/i.test(e.message ?? ""));

/**
 * A signature of what a save stores: the synced keys (in any key order) and the time zone that goes with it. Two saves
 * with the same signature store the same thing, so the second is not sent.
 */
export function progressSig(data: unknown, tz: string): string {
  const d = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
  return canonical([Object.fromEntries(SYNCED_KEYS.map((k) => [k, d[k]])), tz]);
}

/** The stored copy, rebuilt from what was sent and the keys the server kept differently. */
export function backFromDiff(sent: SyncedProgress, diff: unknown): Record<string, unknown> {
  const d = diff && typeof diff === "object" && !Array.isArray(diff) ? (diff as Record<string, unknown>) : {};
  const out: Record<string, unknown> = { ...sent, ...d };
  delete out.clock;
  return out;
}

/** When save_progress is missing, ask again only after this long (the owner may run the migration any time). */
export const RPC_MISSING_RETRY = 10 * 60_000;
let rpcMissingAt = -Infinity;
/** For tests: forget that the function was missing. */
export const resetSaveRpc = () => { rpcMissingAt = -Infinity; };

export type SaveResult =
  | { ok: true; back: Record<string, unknown> | null; via: "rpc" | "upsert" }
  | { ok: false; error: DbError; via: "rpc" | "upsert" };

/**
 * Save `sent` (with the time zone, as the server's clock checks want it) for `userId`. On success, `back` is the copy
 * the server stored (null only when the older path returned nothing), for serverCorrections.
 */
export async function saveProgress(sb: SaveClient, userId: string, sent: SyncedProgress, tz: string, updatedAt: string, nowMs = Date.now()): Promise<SaveResult> {
  const data = { ...sent, clock: { tz } };
  if (nowMs - rpcMissingAt >= RPC_MISSING_RETRY) {
    const { data: diff, error } = await sb.rpc("save_progress", { p_data: data, p_updated_at: updatedAt });
    if (!error) { rpcMissingAt = -Infinity; return { ok: true, back: backFromDiff(sent, diff), via: "rpc" }; }
    if (!missingFunction(error)) return { ok: false, error, via: "rpc" };
    rpcMissingAt = nowMs;
  }
  const { data: row, error } = await sb.from("progress").upsert({ user_id: userId, data, updated_at: updatedAt }).select("data").maybeSingle();
  if (error) return { ok: false, error, via: "upsert" };
  const back = row?.data && typeof row.data === "object" && !Array.isArray(row.data) ? (row.data as Record<string, unknown>) : null;
  return { ok: true, back, via: "upsert" };
}
