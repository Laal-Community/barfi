// The blue verified badge beside the name of a learner who has Barfi Super RIGHT NOW (components/SuperBadge.tsx).
// The learner's own badge comes from their own Super status (lib/superPlan, the same one that gives unlimited energy),
// so it shows offline too and goes away the moment Super ends. Other learners' badges come from the server's one Super
// status through public.super_badges (supabase/migrations/0023_certificate_verification.sql), which answers only WHICH
// of the asked ids are Super now: never an end date, an email or how Super was given.
// Ids asked for in the same moment are sent together (one request for a whole league table or feed page) and each
// answer is kept for BADGE_TTL_MS, so a badge also disappears within a few minutes after someone's Super expires.
import { create } from "zustand";

export const BADGE_TTL_MS = 5 * 60_000;
/** Ids per request (the server takes at most 300). */
export const BADGE_BATCH = 200;

interface BadgeState {
  /** id → [is Super, when it was asked (ms)] */
  known: Record<string, readonly [boolean, number]>;
  /** The server has no super_badges (migration not run yet): stop asking until the app reopens. */
  missing: boolean;
}
export const useSuperBadges = create<BadgeState>(() => ({ known: {}, missing: false }));

/** What answers "which of these are Super?": the Supabase RPC in the app, a stub in tests. */
export type BadgeFetcher = (ids: string[]) => Promise<{ ids: string[] } | { missing: true } | null>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isMissing = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42883" || e.code === "PGRST202" || /could not find the function|does not exist|schema cache/i.test(e.message ?? ""));

const supabaseFetcher: BadgeFetcher = async (ids) => {
  const { getSupabase, useCloud } = await import("./supabase");
  const sb = await getSupabase();
  if (!sb || !useCloud.getState().user) return null;
  const { data, error } = await sb.rpc("super_badges", { p_ids: ids });
  if (error) return isMissing(error) ? { missing: true } : null;
  const rows = Array.isArray(data) ? data : [];
  // setof uuid comes back as plain strings (or { super_badges: id } on older PostgREST versions).
  return { ids: rows.map((r) => (typeof r === "string" ? r : (r as Record<string, string>)?.super_badges)).filter((x): x is string => typeof x === "string") };
};

let fetcher: BadgeFetcher = supabaseFetcher;
/** Tests: answer with a stub instead of the server. */
export function setBadgeFetcher(f: BadgeFetcher | null) { fetcher = f ?? supabaseFetcher; }

const queue = new Set<string>();
const inFlight = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

/** True when this id needs asking (never asked, or asked longer than BADGE_TTL_MS ago). */
export function stale(id: string, now = Date.now(), s: BadgeState = useSuperBadges.getState()): boolean {
  const k = s.known[id];
  return !k || now - k[1] > BADGE_TTL_MS;
}

/** Ask the server about these learners soon (batched). Ids that are known and fresh are not asked again. */
export function requestSuperBadges(ids: Iterable<string | null | undefined>, now = Date.now()) {
  if (useSuperBadges.getState().missing) return;
  for (const id of ids) if (id && UUID.test(id) && !inFlight.has(id) && stale(id, now)) queue.add(id);
  if (queue.size && !timer) timer = setTimeout(() => void flushSuperBadges(), 30);
}

/** Send what is waiting now (the timer calls this; tests call it directly). */
export async function flushSuperBadges(): Promise<void> {
  if (timer) { clearTimeout(timer); timer = null; }
  const all = [...queue]; queue.clear();
  for (let i = 0; i < all.length; i += BADGE_BATCH) {
    const ids = all.slice(i, i + BADGE_BATCH);
    ids.forEach((id) => inFlight.add(id));
    try {
      const r = await fetcher(ids);
      if (!r) continue; // offline / signed out: keep what we had, ask again next time
      if ("missing" in r) { useSuperBadges.setState({ missing: true }); return; }
      const on = new Set(r.ids), at = Date.now();
      useSuperBadges.setState((s) => ({ known: { ...s.known, ...Object.fromEntries(ids.map((id) => [id, [on.has(id), at] as const])) } }));
    } catch { /* offline: ask again next time */ } finally { ids.forEach((id) => inFlight.delete(id)); }
  }
}

/** Forget every answer (sign-out, tests). */
export function resetSuperBadges() {
  queue.clear(); inFlight.clear();
  if (timer) { clearTimeout(timer); timer = null; }
  useSuperBadges.setState({ known: {}, missing: false });
}

/**
 * Whether the badge shows. The learner's own row uses their own Super status; anyone else's uses the server's last
 * answer about them, and only while that answer is fresh enough (an old "yes" is not shown forever).
 */
export function badgeVisible(o: { me: boolean; ownSuper: boolean; known?: readonly [boolean, number]; now?: number }): boolean {
  if (o.me) return o.ownSuper;
  if (!o.known) return false;
  return o.known[0] && (o.now ?? Date.now()) - o.known[1] <= 2 * BADGE_TTL_MS;
}
