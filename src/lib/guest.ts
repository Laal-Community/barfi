// Offline guest mode. Signing in is required whenever cloud save is on, but signing in needs the internet. A learner
// who opens Barfi with no saved session while offline (or while the sign-in server cannot be reached) goes straight
// into the app as a guest on this device: lessons, XP, streak, energy and the rest are saved locally as always. When
// the device is back online a dismissable sign-in sheet is offered (components/GuestPrompt), and on sign-in the guest's
// progress is merged into the account (lib/guestMerge, called from lib/sync).
//
// The guest flag lives in localStorage together with a snapshot of the counters at the moment guest mode began, so
// the merge can tell what was earned as a guest from what the device already held (never counting anything twice).
import { create } from "zustand";
import { isNative } from "./platform";

export const GUEST_KEY = "barfi-guest";
export const ASKED_KEY = "barfi-guest-asked";
/** The Supabase session key (lib/supabase storageKey). */
const AUTH_KEY = "barfi-auth";
/** The sign-in sheet is offered again at most this often (on the next reconnect, app open or finished lesson). */
export const PROMPT_GAP = 15 * 60_000;
/** The longest a connectivity check may take. */
export const PROBE_WAIT = 5000;

/** The counters on this device when guest mode began. */
export interface GuestBaseline {
  since: number;
  xp: number;
  gemsEarned: number;
  gemsSpent: number;
  perfectLessons: number;
  wordsLearned: number;
  questsClaimed: number;
  history: Record<string, number>;
}

export interface BaselineSource {
  xp: number;
  gems: { earned: number; spent: number };
  perfectLessons?: number;
  wordsLearned?: number;
  questsClaimed?: number;
  history?: Record<string, number>;
}

export const baselineOf = (s: BaselineSource, now = Date.now()): GuestBaseline => ({
  since: now,
  xp: s.xp ?? 0,
  gemsEarned: s.gems?.earned ?? 0,
  gemsSpent: s.gems?.spent ?? 0,
  perfectLessons: s.perfectLessons ?? 0,
  wordsLearned: s.wordsLearned ?? 0,
  questsClaimed: s.questsClaimed ?? 0,
  history: { ...(s.history ?? {}) },
});

const store = (): Storage | null => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } };

export function readBaseline(): GuestBaseline | null {
  try {
    const raw = store()?.getItem(GUEST_KEY);
    if (!raw) return null;
    const b = JSON.parse(raw) as GuestBaseline;
    return b && typeof b === "object" && typeof b.xp === "number" ? { ...b, history: b.history ?? {} } : null;
  } catch { return null; }
}

/** guest: this device is in guest mode. unreachable: the sign-in server could not be reached although the browser says online. */
export const useGuest = create<{ guest: boolean; unreachable: boolean }>(() => ({ guest: !!readBaseline(), unreachable: false }));

/** Enter guest mode once (the first snapshot is kept, so re-entering never moves the baseline). */
export function startGuest(s: BaselineSource) {
  if (!readBaseline()) {
    try { store()?.setItem(GUEST_KEY, JSON.stringify(baselineOf(s))); } catch { /* storage full or blocked: still usable this visit */ }
  }
  useGuest.setState({ guest: true });
}

/** Leave guest mode (after the guest's progress was saved to an account). */
export function endGuest() {
  try { store()?.removeItem(GUEST_KEY); store()?.removeItem(ASKED_KEY); } catch { /* ignore */ }
  useGuest.setState({ guest: false, unreachable: false });
}

/** True when a Supabase session may be saved on this device (the Android app keeps it in its own storage too). */
export function hasSavedSession(): boolean {
  if (isNative()) return true;
  try { return !!store()?.getItem(AUTH_KEY); } catch { return false; }
}

export type Gate = "app" | "loading" | "signin";
export interface GateInput {
  cloud: boolean; checked: boolean; signedIn: boolean; guest: boolean; online: boolean; savedSession: boolean; unreachable: boolean;
}

/**
 * What the app shows at start. Online, the sign-in gate stays as before. Offline (or with the sign-in server out of
 * reach) the app opens at once as a guest, except that a saved session is waited for first (at most AUTH_CHECK_WAIT).
 */
export function authGate(s: GateInput): Gate {
  if (!s.cloud || s.signedIn || s.guest) return "app";
  if (!s.online || s.unreachable) return s.savedSession && !s.checked ? "loading" : "app";
  return s.checked ? "signin" : "loading";
}

/** True when the app opens without an account and should enter guest mode. */
export const needsGuest = (s: GateInput) => s.cloud && !s.signedIn && !s.guest && authGate(s) === "app";

/** A real connectivity check: the sign-in server answers (navigator.onLine only says a network is attached). */
export async function probeCloud(fetchImpl: typeof fetch = fetch, ms = PROBE_WAIT): Promise<boolean> {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim(), key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  if (!url || !key) return false;
  const ctrl = typeof AbortController === "undefined" ? null : new AbortController();
  const t = setTimeout(() => ctrl?.abort(), ms);
  try {
    const r = await fetchImpl(`${url}/auth/v1/health`, { headers: { apikey: key }, cache: "no-store", signal: ctrl?.signal });
    return r.ok;
  } catch { return false; } finally { clearTimeout(t); }
}

export function lastAsked(): number {
  try { return Number(store()?.getItem(ASKED_KEY)) || 0; } catch { return 0; }
}
export function markAsked(now = Date.now()) {
  try { store()?.setItem(ASKED_KEY, String(now)); } catch { /* ignore */ }
}
/** The sign-in sheet may be offered now: never asked yet, or asked at least PROMPT_GAP ago. */
export const mayAsk = (now: number, asked: number, gap = PROMPT_GAP) => !asked || now - asked >= gap || now < asked;
