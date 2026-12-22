// Barfi's clock: server-trusted time for everything that grants something (a new streak day, daily quests, energy
// coming back, Barfi Super running out). The phone's own clock (Date.now()) is never trusted for these, because
// anyone can change it in the phone's settings.
//
// How it works:
//   * A monotonic counter measures elapsed time and cannot be changed from the settings: performance.now() on the
//     web (it restarts with each page load), Android's SystemClock.elapsedRealtime() in the app (it keeps counting
//     across app restarts until the phone reboots; see BarfiClockPlugin.java). Each run of that counter is a
//     "session" (a page load on the web, a boot on Android).
//   * When the server answers (lib/sync: public.server_now / public.progress_clock), its time is pinned to the
//     counter: an ANCHOR. From then on, now() = anchor.server + time elapsed on the counter, whatever the phone's
//     clock says. The anchor is saved, so on Android it stays valid after the app is closed, until a reboot.
//   * Without an anchor for this session (offline since the page loaded or the phone rebooted), time is PROVISIONAL:
//     the phone's clock as it was when the session started (never earlier than the last server time seen), plus the
//     counter. Changing the clock while the app is open is ignored. Anything this grants is checked by the server
//     on the next sync (supabase/migrations/0016_server_time.sql) and quietly not counted if it does not hold.
//
// Nothing here throws or shows anything: the app keeps working offline; only rewards wait for the server.

export interface ClockSource {
  /** The phone's wall clock (ms since 1970). Only a fallback when there is no anchor. */
  wall(): number;
  /** A monotonic counter in ms (never goes back and ignores clock changes within one session). */
  mono(): number;
  /** Which run of the counter this is (a page load, or a phone boot on Android). */
  session(): string;
  /** True when the counter may have stopped while the device slept (web): a forward jump after the page was hidden is then believed, provisionally. */
  sleepy?: boolean;
}

/** The server's time pinned to the counter. `id` is the anchor id the server stored (signed in), so it can verify runs later. */
export interface Anchor { id: string | null; session: string; mono: number; server: number }
/** Where a moment happened on the counter, kept with each offline run so the server can place it in time. */
export interface MonoStamp { s: string; m: number; a: string | null; am: number | null; prov: boolean }

/** A phone clock this far from the trusted clock counts as changed. */
export const JUMP_MS = 2 * 60_000;
/** Answers slower than this are not precise enough to anchor to. */
export const MAX_RTT_MS = 15_000;
const KEY = "barfi-clock";

const randomId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`);
const pageSession = `w-${randomId()}`;
const perf = () => (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now());
export const webSource: ClockSource = { wall: () => Date.now(), mono: perf, session: () => pageSession, sleepy: true };

let source: ClockSource = webSource;
let anchor: Anchor | null = null;
let lastServer = 0;
let local: { session: string; mono: number; wall: number } | null = null;
let hidden = false;
let jumped = false;

interface Saved { anchor?: Anchor | null; lastServer?: number }
function load() {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    const s = raw ? (JSON.parse(raw) as Saved) : null;
    if (s && typeof s === "object") {
      const a = s.anchor;
      anchor = a && typeof a.session === "string" && Number.isFinite(a.mono) && Number.isFinite(a.server) ? { id: typeof a.id === "string" ? a.id : null, session: a.session, mono: a.mono, server: a.server } : null;
      lastServer = Number.isFinite(s.lastServer) ? Number(s.lastServer) : 0;
    }
  } catch { anchor = null; lastServer = 0; }
}
function save() {
  try { if (typeof localStorage !== "undefined") localStorage.setItem(KEY, JSON.stringify({ anchor, lastServer } satisfies Saved)); } catch { /* storage blocked: keep it in memory */ }
}
load();
if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") markHidden(); });
}

/** The anchor for the current session, or null (offline since this page load / boot). */
function liveAnchor(m: number, s: string): Anchor | null {
  return anchor && anchor.session === s && m >= anchor.mono ? anchor : null;
}

/** Trusted time now (ms since 1970). Use this instead of Date.now() for anything that grants something. */
export function now(): number {
  const m = source.mono(), s = source.session();
  const a = liveAnchor(m, s);
  const wall = source.wall();
  if (a) {
    const t = a.server + (m - a.mono);
    if (Math.abs(wall - t) <= JUMP_MS) return t;
    if (!(source.sleepy && hidden && wall > t)) { jumped = true; return t; }
    // Web only: the page slept with the anchor; the counter may have paused. Fall back to provisional time until
    // the next sync re-anchors (lib/sync resyncs on resume).
    anchor = null; save(); local = null;
  }
  if (!local || local.session !== s || m < local.mono) local = { session: s, mono: m, wall: Math.max(wall, lastServer) };
  let t = local.wall + (m - local.mono);
  if (Math.abs(wall - t) > JUMP_MS) {
    // A forward jump after the page was hidden may be real (the web counter can pause while a laptop sleeps): believe
    // it provisionally, the server checks it later. Any other jump (the clock was changed) is ignored.
    if (source.sleepy && hidden && wall > t) { local = { session: s, mono: m, wall }; t = wall; hidden = false; }
    else jumped = true;
  }
  return Math.max(t, lastServer);
}

/** True when now() is pinned to the server (no clock change can move it); false while provisional. */
export const isTrusted = () => liveAnchor(source.mono(), source.session()) !== null;
/** True once the phone's clock was seen to disagree with the trusted clock (for diagnostics only; nothing is shown). */
export const clockWasChanged = () => jumped;
/** The latest server time seen: real time is never earlier than this. */
export const lastServerTime = () => lastServer;

/** This moment on the counter, to keep with something done offline (see lib/offlineQueue). */
export function stamp(): MonoStamp {
  const m = source.mono(), s = source.session(), a = liveAnchor(m, s);
  return { s, m: Math.round(m), a: a?.id ?? null, am: a ? Math.round(a.mono) : null, prov: !a };
}
/** The counter right now (session and ms), sent with a server-time request. */
export const monoNow = () => ({ s: source.session(), m: source.mono() });

/**
 * Pin the server's answer to the counter. `m0`/`m1` are the counter before and after the request; the server's time
 * is taken at the middle of the round trip. Returns false (nothing changes) for a slow answer or another session.
 */
export function applyServerTime(serverMs: number, m0: { s: string; m: number }, m1: { s: string; m: number }, id: string | null = null): boolean {
  if (!Number.isFinite(serverMs) || m0.s !== m1.s || m1.m < m0.m || m1.m - m0.m > MAX_RTT_MS) return false;
  const server = serverMs + (m1.m - m0.m) / 2;
  anchor = { id, session: m1.s, mono: m1.m, server };
  lastServer = Math.max(lastServer, server);
  local = null; jumped = false;
  save();
  return true;
}

/** The learner's local calendar day (YYYY-MM-DD) at trusted time `t`, in the phone's time zone. */
export const localDayAt = (t: number) => new Date(t).toLocaleDateString("en-CA");
/** Today on the trusted clock, in the phone's time zone (the day the app has always used, now anchored to the server). */
export const clockToday = () => localDayAt(now());
/** The phone's IANA time zone (sent to the server so it computes the same day). */
export function timeZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kabul"; } catch { return "Asia/Kabul"; }
}

/** The page was hidden (or the app went to the background): the web counter may pause while the device sleeps. */
export function markHidden() { hidden = true; }

/** Use another clock source (the Android counter; fake clocks in tests). Keeps the saved anchor (it only matches its own session). */
export function setClockSource(next: ClockSource) { source = next; local = null; }
export const clockSource = () => source;
/** Forget everything (tests, and a sign-out never needs it: time is not per account). */
export function resetClock(opts: { keepStorage?: boolean } = {}) {
  anchor = null; lastServer = 0; local = null; hidden = false; jumped = false;
  if (!opts.keepStorage) { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
  else load();
}
