// Cloud save: merge local and cloud progress on sign-in, then save every change (debounced) while online.
// Offline, progress keeps going on the device (lessons, streak, XP, quests, energy). When the connection comes back
// the cloud copy is merged in first (never blindly overwritten), runs finished offline are checked in again
// (lib/offlineQueue), and the result is saved.
import type { AuthError } from "@supabase/supabase-js";
import { useStore, syncedOf, SYNCED_KEYS, weekXp, noPaid, streakNow } from "../store";
import { pushGameData } from "./leaderboard";
import { authRedirect, getSupabase, useCloud } from "./supabase";
import { mergeProgress, parseProgress } from "./progress";
import { reconcile } from "./offlineQueue";
import { authParams, isNative, NATIVE_AUTH_BRIDGE } from "./platform";
import { isOnline } from "./net";
import { readBaseline, endGuest } from "./guest";
import { mergeGuest } from "./guestMerge";
import { applyServerTime, monoNow, now as clockNow, timeZone, isTrusted } from "./clock";
import { serverCorrections } from "./serverTime";
import { missingFunction, progressSig, saveProgress, type SaveClient } from "./progressSave";

const SAVE_DELAY = 3000;
const RETRY_DELAY = 30000;
let started = false, userId: string | null = null, dirty = false, applying = false;
let timer: ReturnType<typeof setTimeout> | undefined;
/**
 * Signature (lib/progressSave progressSig) of what the cloud holds for this account as far as this device knows: set
 * after each successful save and after reading the cloud copy. A save of exactly that is not sent (no upload, no
 * answer): only real changes reach the cloud. Null when unknown (signed out, a new account, after a failed save).
 */
let savedSig: string | null = null;

const setStatus = (status: ReturnType<typeof useCloud.getState>["status"]) => useCloud.setState({ status });
const online = () => isOnline() && (typeof navigator === "undefined" || navigator.onLine !== false);
/** Back online or back in the foreground: merge with the cloud, then save (at most every RESYNC_GAP). */
const RESYNC_GAP = 20000;
let lastResync = -Infinity;
function resync() {
  if (!online()) return;
  // Signed in or not, the clock is pinned to the server again (a resumed page or app may have slept).
  if (!userId) { void syncClock(); return; }
  if (performance.now() - lastResync < RESYNC_GAP) return;
  lastResync = performance.now();
  void pullAndMerge();
}

let lastClock = -Infinity;
/** When the server has no clock functions yet (0016 not run), ask again only after this long. */
const CLOCK_MISSING_RETRY = 10 * 60_000;
let clockMissingAt = -Infinity;
/** Anchors older than this are refreshed before a save (they stay valid; this only keeps drift small). */
const CLOCK_FRESH = 15 * 60_000;
/**
 * Ask the server for the time and pin lib/clock to it. Signed in, the runs finished on this device that the cloud has
 * not seen yet go along, so the server can place them in time from the phone's counter (public.progress_clock).
 * Without the 0016 migration, or offline, nothing changes: the clock stays provisional and the app works as before.
 */
export async function syncClock(): Promise<boolean> {
  const sb = await getSupabase();
  if (!sb || !online()) return false;
  // Not deployed yet: the app keeps its provisional clock (clock changes inside a session are still ignored) and the
  // saves go through as before; nothing breaks and nothing is lost.
  if (performance.now() - clockMissingAt < CLOCK_MISSING_RETRY) return false;
  const m0 = monoNow();
  try {
    if (userId) {
      const runs = (useStore.getState().pendingRuns ?? []).flatMap((r) => (r.mono ? [{ id: r.id, mono: { s: r.mono.s, m: r.mono.m, a: r.mono.a } }] : []));
      const { data, error } = await sb.rpc("progress_clock", { p_session: m0.s, p_mono: m0.m, p_tz: timeZone(), p_runs: runs });
      if (missingFunction(error)) clockMissingAt = performance.now();
      if (error || !data || typeof data !== "object") return false;
      const ok = applyServerTime(Number((data as { now?: unknown }).now), m0, monoNow(), ((data as { anchor?: unknown }).anchor as string | null) ?? null);
      if (ok) lastClock = performance.now();
      return ok;
    }
    const { data, error } = await sb.rpc("server_now");
    if (missingFunction(error)) clockMissingAt = performance.now();
    if (error) return false;
    const ok = applyServerTime(Number(data), m0, monoNow(), null);
    if (ok) lastClock = performance.now();
    return ok;
  } catch { return false; }
}

/** Merges with the cloud now (pull to refresh on the home screen). Does nothing when signed out or offline. */
export async function syncNow() {
  if (!userId || !online()) return;
  lastResync = performance.now();
  await pullAndMerge();
}

export async function startSync() {
  if (started) return;
  started = true;
  const sb = await getSupabase();
  if (!sb) return useCloud.setState({ checked: true });
  void syncClock(); // the time first: signed out it still pins the clock (public.server_now)
  sb.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") useCloud.setState({ recovery: true });
    const u = session?.user ?? null;
    useCloud.setState({ user: u ? { id: u.id, email: u.email ?? "" } : null, checked: true });
    if (u && u.id !== userId) {
      userId = u.id; savedSig = null;
      // Supabase asks not to await its own calls inside this callback.
      setTimeout(() => { void pullAndMerge(); void import("./pay").then((m) => m.refreshEntitlements()); void import("./superPlan").then((m) => m.refreshSuper()); }, 0);
    } else if (!u) {
      userId = null; savedSig = null; dirty = false; clearTimeout(timer); setStatus("idle");
      useStore.getState().setPaid(noPaid()); // bought gems and Plus belong to the account, not the device
      useStore.getState().setSuperUntil(0); // so does Barfi Super
    }
  });
  useStore.subscribe((s, prev) => {
    if (applying || !userId) return;
    if (SYNCED_KEYS.some((k) => s[k] !== prev[k])) schedule();
  });
  // Never push straight away when the connection returns: another device may have saved meanwhile.
  window.addEventListener("online", () => { lastResync = -Infinity; resync(); });
  window.addEventListener("barfi:resume", resync);
  window.addEventListener("offline", () => { if (userId) setStatus("offline"); });
}

function schedule(delay = SAVE_DELAY) {
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(() => void push(), delay);
}

/** Merge the cloud copy into this device, then save the result back. */
async function pullAndMerge() {
  const sb = await getSupabase(), id = userId;
  if (!sb || !id) return;
  if (!online()) { dirty = true; return setStatus("offline"); }
  setStatus("saving");
  // The time and the runs finished offline first, so the save below is checked against verified days.
  await syncClock();
  const { data, error } = await sb.from("progress").select("data").eq("user_id", id).maybeSingle();
  if (error) { console.warn("Barfi cloud: could not read progress", error.message); setStatus("error"); return schedule(RETRY_DELAY); }
  if (id !== userId) return;
  const local = syncedOf(useStore.getState());
  let merged = local;
  let cloud: ReturnType<typeof parseProgress> | null = null;
  if (data?.data) {
    try { cloud = parseProgress(data.data); }
    catch { console.warn("Barfi cloud: ignoring a cloud copy that is not valid progress"); }
  }
  // What the cloud holds now: the save below is skipped when the merged copy is exactly that (nothing new to send).
  savedSig = cloud ? progressSig(data!.data, timeZone()) : null;
  // Progress made as an offline guest (lib/guest) is added to the account once; then this device is no longer a guest.
  const guest = readBaseline();
  if (guest) merged = mergeGuest(local, cloud, guest);
  else if (cloud) merged = mergeProgress(local, cloud);
  // Runs finished on this device that the cloud has not seen yet must survive the merge.
  merged = reconcile(merged, useStore.getState().pendingRuns ?? []);
  applying = true;
  try { useStore.getState().applyProgress(merged); } finally { applying = false; }
  // The merged copy is on the device now, so a later merge must not add the guest's progress again.
  if (guest) { endGuest(); savedSig = null; }
  await push();
}

async function push() {
  clearTimeout(timer);
  const sb = await getSupabase(), id = userId;
  if (!sb || !id) return;
  if (!online()) { dirty = true; return setStatus("offline"); }
  dirty = false;
  // Nothing changed since the last save (or the cloud already has exactly this): send nothing. Runs still waiting to
  // be checked in always go through the save (their check-in and markSynced ride on it).
  if (savedSig !== null && !(useStore.getState().pendingRuns ?? []).length && progressSig(syncedOf(useStore.getState()), timeZone()) === savedSig) {
    if (useCloud.getState().status !== "saved") setStatus("saved");
    void pushLeague().finally(() => import("./social").then((m) => m.flushFeed()).catch(() => {}));
    return;
  }
  setStatus("saving");
  // Runs waiting to be placed in time, or an old anchor: check in with the server's clock before saving.
  if ((useStore.getState().pendingRuns ?? []).length || !isTrusted() || performance.now() - lastClock > CLOCK_FRESH) await syncClock();
  if (id !== userId) return;
  const savedAt = clockNow();
  const sent = syncedOf(useStore.getState()), tz = timeZone();
  // The time zone goes with the save so the server counts the same local day (0016_server_time.sql). The answer is only
  // what the server kept differently (0018_save_progress.sql), or the whole stored copy before that migration is run.
  const res = await saveProgress(sb as unknown as SaveClient, id, sent, tz, new Date(savedAt).toISOString());
  if (!res.ok) { savedSig = null; console.warn("Barfi cloud: could not save progress", res.error.message); setStatus(online() ? "error" : "offline"); return schedule(RETRY_DELAY); }
  if (id === userId) savedSig = res.back ? progressSig(res.back, tz) : null;
  // The server may have kept something a changed clock tried to grant: take its values (quietly, no message).
  const fix = res.back ? serverCorrections(sent, res.back, syncedOf(useStore.getState())) : null;
  if (fix) { applying = true; try { useStore.setState(fix); } finally { applying = false; } }
  useStore.getState().markSynced(savedAt);
  if (!dirty) setStatus("saved");
  // The public profile first, then feed posts waiting on this device (both optional).
  void pushLeague().finally(() => import("./social").then((m) => m.flushFeed()).catch(() => {}));
}

// Public profile and weekly XP for leagues: sent with the progress save, only when something they show changed.
let leagueSig = "";
async function pushLeague() {
  const s = useStore.getState();
  const sig = JSON.stringify([weekXp(s), s.xp, s.profile?.name, s.profile?.avatar, streakNow(s)]);
  if (sig === leagueSig) return;
  try {
    const r = await pushGameData();
    if (r.ok) leagueSig = sig;
    else if (r.notReady) leagueSig = sig; // tables not created yet: do not retry on every save
  } catch { /* leagues are optional; progress is already saved */ }
}

export type AuthProblem = "invalid" | "unconfirmed" | "weak" | "exists" | "rate" | "network" | "other";
function problem(e: AuthError | Error): AuthProblem {
  const code = (e as AuthError).code ?? "", msg = e.message.toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login")) return "invalid";
  if (code === "email_not_confirmed") return "unconfirmed";
  if (code === "weak_password" || msg.includes("password should")) return "weak";
  if (code === "user_already_exists" || code === "email_exists") return "exists";
  if (code.startsWith("over_") || (e as AuthError).status === 429) return "rate";
  if (!online() || msg.includes("fetch") || msg.includes("network")) return "network";
  return "other";
}
type Result<T = object> = ({ ok: true } & T) | { ok: false; problem: AuthProblem };
const fail = (e: AuthError | Error): { ok: false; problem: AuthProblem } => ({ ok: false, problem: problem(e) });

async function client() {
  const sb = await getSupabase();
  if (!sb) throw new Error("cloud disabled");
  return sb;
}

export async function signIn(email: string, password: string): Promise<Result> {
  try {
    const { error } = await (await client()).auth.signInWithPassword({ email, password });
    return error ? fail(error) : { ok: true };
  } catch (e) { return fail(e as Error); }
}

/** Create an account. When the project asks for email confirmation there is no session yet: `confirm` is true. */
export async function signUp(email: string, password: string): Promise<Result<{ confirm: boolean }>> {
  try {
    const { data, error } = await (await client()).auth.signUp({ email, password, options: { emailRedirectTo: authRedirect() } });
    if (error) return fail(error);
    // An existing, confirmed address comes back with no identities (Supabase hides that the account exists).
    if (data.user && data.user.identities?.length === 0) return { ok: false, problem: "exists" };
    return { ok: true, confirm: !data.session };
  } catch (e) { return fail(e as Error); }
}

/**
 * Sign in (or sign up) with Google. On the website the browser leaves for Google and comes back to the app, already
 * signed in. In the app Google opens in a browser tab and returns to https://barfiaf.vercel.app/auth/app, which opens
 * af.barfi.app://login-callback (the tab cannot be sent to the app's scheme directly).
 */
export async function signInWithGoogle(): Promise<Result> {
  try {
    if (isNative()) {
      const { data, error } = await (await client()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: NATIVE_AUTH_BRIDGE, skipBrowserRedirect: true } });
      if (error) return fail(error);
      if (!data?.url) return { ok: false, problem: "other" };
      // A Custom Tab of a browser that has them (Chrome on most phones), so a default browser without Custom Tabs
      // (Mi Browser on Xiaomi) does not take the sign-in out of the app into a full browser.
      const { openAuthTab } = await import("./authTab");
      if (await openAuthTab(data.url, "#3b78c2")) return { ok: true };
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url: data.url, presentationStyle: "popover", toolbarColor: "#3b78c2" });
      return { ok: true };
    }
    // On barfiaf.vercel.app a tap normally lands on Google's own button laid over the pill (components/GoogleButton),
    // which ends in signInWithGoogleIdToken. Reaching here on the website means that button was not available: redirect.
    const sb = await client();
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + import.meta.env.BASE_URL } });
    return error ? fail(error) : { ok: true };
  } catch (e) { return fail(e as Error); }
}

/**
 * Website, Google's popup returned an ID token (lib/googleIdentity): trade it for a Supabase session, with the raw nonce
 * whose hash Google signed into it. If Supabase refuses it, fall back to the redirect sign-in.
 */
export async function signInWithGoogleIdToken(credential: string, nonce: string): Promise<Result> {
  try {
    const sb = await client();
    const { error } = await sb.auth.signInWithIdToken({ provider: "google", token: credential, nonce });
    if (!error) return { ok: true };
    console.warn("Barfi cloud: Google ID token sign-in failed, using the redirect", error.message);
    const r = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + import.meta.env.BASE_URL } });
    return r.error ? fail(r.error) : { ok: true };
  } catch (e) { return fail(e as Error); }
}

/** Codes already traded: the same result can arrive twice (App Link and the bridge page, or launch URL and resume). */
const usedCodes = new Set<string>();

/**
 * The Android app was opened by the sign-in result, either af.barfi.app://login-callback?… or the verified App Link
 * https://barfiaf.vercel.app/auth/app/?…: trade its code (or tokens) for a session and close the browser tab.
 */
export async function finishNativeSignIn(link: string): Promise<boolean> {
  // The result is in hand: close the sign-in tab right away (also when it carries an error).
  void import("@capacitor/browser").then(({ Browser }) => Browser.close()).catch(() => {});
  const params = authParams(link);
  const code = params.get("code"), access = params.get("access_token"), refresh = params.get("refresh_token");
  if (code && usedCodes.has(code)) return true;
  const sb = await getSupabase();
  if (!sb) return false;
  try {
    if (code) { usedCodes.add(code); const { error } = await sb.auth.exchangeCodeForSession(code); if (error) { usedCodes.delete(code); throw error; } }
    else if (access && refresh) { const { error } = await sb.auth.setSession({ access_token: access, refresh_token: refresh }); if (error) throw error; }
    else return false;
    return true;
  } catch (e) {
    console.warn("Barfi cloud: Google sign-in did not finish", (e as Error).message);
    return false;
  }
}

export async function sendPasswordReset(email: string): Promise<Result> {
  try {
    const { error } = await (await client()).auth.resetPasswordForEmail(email, { redirectTo: authRedirect() });
    return error ? fail(error) : { ok: true };
  } catch (e) { return fail(e as Error); }
}

export async function setNewPassword(password: string): Promise<Result> {
  try {
    const { error } = await (await client()).auth.updateUser({ password });
    if (error) return fail(error);
    useCloud.setState({ recovery: false });
    return { ok: true };
  } catch (e) { return fail(e as Error); }
}

/** Sign out after saving anything still waiting; progress stays on this device. */
export async function signOut() {
  if (dirty && userId) await push();
  await (await client()).auth.signOut();
}

export type DeleteAccountResult = { ok: true } | { ok: false; problem: "missing" | "admin" | "network" | "other" };

/**
 * Delete the signed-in learner's account and everything saved with it (public.delete_my_account, migration 0022),
 * then sign out and erase this device's copy too. Nothing is saved to the cloud on the way out.
 * "missing": the server does not have the function yet (0022 not run) — the app points to the support email instead.
 */
export async function deleteMyAccount(): Promise<DeleteAccountResult> {
  if (!online()) return { ok: false, problem: "network" };
  let sb;
  try { sb = await client(); } catch { return { ok: false, problem: "other" }; }
  // Stop every pending save first: the account is going away.
  dirty = false; clearTimeout(timer);
  try {
    const { error } = await sb.rpc("delete_my_account");
    if (error) {
      if (missingFunction(error)) return { ok: false, problem: "missing" };
      if ((error as { code?: string }).code === "P0001") return { ok: false, problem: "admin" };
      return { ok: false, problem: online() ? "other" : "network" };
    }
  } catch { return { ok: false, problem: online() ? "other" : "network" }; }
  userId = null; savedSig = null; dirty = false;
  try { await sb.auth.signOut({ scope: "local" }); } catch { /* the session is gone with the account anyway */ }
  eraseDeviceData();
  return { ok: true };
}

/** Forget this device's copy of Barfi's data: progress, the tutor's saved results, and small markers. */
export function eraseDeviceData(): void {
  try { useStore.getState().reset(); useStore.setState({ profile: null, language: null, paid: noPaid(), superUntil: 0 }); } catch { /* ignore */ }
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      // The cookie/analytics choice is about this device, not the account: it stays.
      if (k && (k.startsWith("barfi-") || k.startsWith("programming-fundamentals") || k === "pf-language") && k !== "barfi-consent") keys.push(k);
    }
    for (const k of keys) localStorage.removeItem(k);
  } catch { /* storage may be unavailable */ }
}
