// Study buddies: pure rules for invite codes and links, the once-only invite popup, and the nudge limit shown in the
// app. The server enforces the same limits (supabase/migrations/0008_study_buddies.sql); these only shape the UI.
import { PUBLIC_SITE } from "./platform";

/** Letters and digits a code is made of: no 0/O, 1/I/L, so a code read aloud or typed by hand is not mistaken. */
export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const CODE_LENGTH = 6;
const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);
export const isInviteCode = (s: unknown): s is string => typeof s === "string" && CODE_RE.test(s);

/** The invite link for a code: https://barfiaf.vercel.app/i/CODE (opens the Android app through its App Link). */
export const inviteLink = (code: string) => `${PUBLIC_SITE}i/${code}`;

/** Persian (۰-۹) and Arabic-Indic (٠-٩) digits as ASCII. */
const asciiDigits = (s: string) => s.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

/**
 * A code from whatever the learner typed or pasted: the code itself (any case, with spaces or dashes, Persian digits),
 * or a whole invite link (…/i/CODE or ?invite=CODE). Null when it is not a valid code.
 */
export function parseInviteCode(input: string | null | undefined): string | null {
  if (!input) return null;
  const s = asciiDigits(String(input)).trim();
  const fromLink = s.match(/\/i\/([A-Za-z0-9-]{4,12})\/?(?:[?#].*)?$/) ?? s.match(/[?&]invite=([A-Za-z0-9-]{4,12})/);
  const raw = (fromLink ? fromLink[1] : s).replace(/[\s\-_.]/g, "").toUpperCase();
  return isInviteCode(raw) ? raw : null;
}

/** The invite code in the page address (/i/CODE under the site's base, or ?invite=CODE), or null. */
export function inviteCodeFromLocation(pathname: string, search: string, base = "/"): string | null {
  const b = base.endsWith("/") ? base : `${base}/`;
  if (pathname.startsWith(`${b}i/`)) {
    const rest = pathname.slice(b.length + 2).replace(/\/$/, "");
    if (!rest.includes("/")) return parseInviteCode(rest);
  }
  const q = new URLSearchParams(search).get("invite");
  return q ? parseInviteCode(q) : null;
}

// ---------- an invite waiting to be accepted (kept through sign-in) ----------
// Kept with when it was opened and whether the app already knew the learner then (signed in, or with progress on this
// device): an invite counts as a referral only for a genuinely new learner, whose account is made after opening it.
// The server decides (public.buddy_accept, supabase/migrations/0024_certificates_and_pro_invites.sql).
const PENDING = "barfi-invite-pending";
export interface PendingInvite { code: string; at: number; existing: boolean }
/** Read what was saved: the current {code, at, existing} or an older app's bare code. */
export function parsePending(raw: string | null): PendingInvite | null {
  if (!raw) return null;
  const bare = parseInviteCode(raw);
  if (bare) return { code: bare, at: 0, existing: false };
  try {
    const v = JSON.parse(raw) as Partial<PendingInvite>;
    const code = parseInviteCode(v?.code ?? null);
    return code ? { code, at: typeof v.at === "number" && Number.isFinite(v.at) ? v.at : 0, existing: v.existing === true } : null;
  } catch { return null; }
}
/** Save an opened invite. Opening the same code again keeps the first open time; "known before" is never cleared. */
export function savePendingInvite(code: string, existing = false, at = Date.now()) {
  try {
    const have = parsePending(localStorage.getItem(PENDING));
    const same = have && have.code === code;
    const v: PendingInvite = { code, at: same && have.at ? Math.min(have.at, at) : at, existing: existing || !!(same && have.existing) };
    localStorage.setItem(PENDING, JSON.stringify(v));
  } catch { /* private mode */ }
}
export function pendingInviteInfo(): PendingInvite | null { try { return parsePending(localStorage.getItem(PENDING)); } catch { return null; } }
export function pendingInvite(): string | null { return pendingInviteInfo()?.code ?? null; }
export function clearPendingInvite() { try { localStorage.removeItem(PENDING); } catch { /* ignore */ } }
/** Seconds since the invite was opened, for the server (null when not known: the server then uses "now"). */
export const openedAgo = (at: number, now = Date.now()) => (at > 0 ? Math.max(0, Math.round((now - at) / 1000)) : null);

/** A random id for this device, kept on it. Sent to the server only for referral abuse checks (stored hashed). */
export function deviceId(): string {
  const KEY = "barfi-device-id";
  try {
    const have = localStorage.getItem(KEY);
    if (have && /^[0-9a-f]{32}$/.test(have)) return have;
    const bytes = new Uint8Array(16);
    (globalThis.crypto ?? { getRandomValues: (a: Uint8Array) => a.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(bytes);
    const id = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(KEY, id);
    return id;
  } catch { return ""; }
}

// ---------- the invite popup at level 2, shown once per account ----------
export const INVITE_POPUP_LEVEL = 2;
const popupKey = (userId: string) => `barfi-invite-popup:${userId}`;
export const invitePopupSeen = (userId: string) => { try { return localStorage.getItem(popupKey(userId)) === "1"; } catch { return true; } };
export const markInvitePopupSeen = (userId: string) => { try { localStorage.setItem(popupKey(userId), "1"); } catch { /* ignore */ } };

/** Show the popup: signed in, level 2 or more, the invite backend answers (we have a code), and never shown before. */
export function shouldShowInvitePopup(a: { userId: string | null; level: number; code: string | null; seen: boolean }): boolean {
  return !!a.userId && a.level >= INVITE_POPUP_LEVEL && isInviteCode(a.code) && !a.seen;
}

// ---------- nudges: one per buddy per day ----------
export type NudgeLog = Record<string, string>; // buddy id → the last local day a nudge went out
const NUDGES = "barfi-nudges-sent";
export function loadNudgeLog(): NudgeLog {
  try { const v = JSON.parse(localStorage.getItem(NUDGES) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v as NudgeLog : {}; } catch { return {}; }
}
/** Remember a nudge sent today, keeping only today's entries. */
export function recordNudge(log: NudgeLog, buddyId: string, day: string): NudgeLog {
  const next: NudgeLog = {};
  for (const [k, v] of Object.entries(log)) if (v === day) next[k] = v;
  next[buddyId] = day;
  try { localStorage.setItem(NUDGES, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export type NudgeState = "practiced" | "sent" | "ready";
/** What the buddy row shows: practiced today (no nudge needed), already nudged today, or a nudge button. */
export function nudgeState(b: { id: string; practicedToday: boolean; nudgedToday: boolean }, log: NudgeLog, day: string): NudgeState {
  if (b.practicedToday) return "practiced";
  if (b.nudgedToday || log[b.id] === day) return "sent";
  return "ready";
}
