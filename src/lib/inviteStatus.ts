// The learner's invites as the server counts them (public.invite_status, supabase/migrations/0024_certificates_and_pro_invites.sql):
// friends who joined with their links and finished a first lesson (unlocks certificates at 2), their Super invite code and
// how many friends joined with it (3 = one free month of Super Barfi for the learner), and whether that month was given.
// Kept on the device per account, so the locked/unlocked certificates and the banner show offline too. Until the
// backend has 0024, `backend` is "missing" and the app hides the Super link and banner (certificates stay locked).
import { create } from "zustand";
import { getSupabase, useCloud } from "./supabase";
import { deviceId, inviteLink } from "./invite";
import { isMissing } from "./buddies";

export interface InviteStatus {
  invites: number;
  kept: string[];
  superCode: string | null;
  superCount: number;
  superPending: number;
  superClaimed: boolean;
  /** When the free month ends (ms), once given. */
  superFreeUntil: number | null;
}
interface State { backend: "unknown" | "ready" | "missing"; userId: string | null; status: InviteStatus | null }
export const useInviteStatus = create<State>(() => ({ backend: "unknown", userId: null, status: null }));

const KEY = "barfi-invite-status";
/** What this device last learned about the server: "ready" once invite_status answered, "missing" before 0024. Lets a
 *  guest (offline, no session) know whether the Super invite exists before showing anything about it. */
export const BACKEND_KEY = "barfi-super-invite-backend";
const rememberBackend = (v: "ready" | "missing") => { try { localStorage.setItem(BACKEND_KEY, v); } catch { /* storage full */ } };
export function lastKnownBackend(): "ready" | "missing" | "unknown" {
  try { const v = localStorage.getItem(BACKEND_KEY); return v === "ready" || v === "missing" ? v : "unknown"; } catch { return "unknown"; }
}
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

/** The server's answer as InviteStatus (anything odd is read as zero / empty). */
export function parseInviteStatus(d: unknown): InviteStatus | null {
  if (!d || typeof d !== "object") return null;
  const r = d as Record<string, unknown>;
  const code = typeof r.pro_code === "string" && /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/.test(r.pro_code) ? r.pro_code : null;
  return {
    invites: num(r.invites), superCount: num(r.pro_count), superPending: num(r.pro_pending),
    kept: Array.isArray(r.kept) ? r.kept.filter((k): k is string => typeof k === "string") : [],
    superCode: code, superClaimed: r.pro_claimed === true,
    superFreeUntil: r.pro_until == null ? null : num(r.pro_until) || null,
  };
}

/** The Super invite link (the same /i/CODE address as a normal link: the server knows it is a Super invite code). */
export const superInviteLink = (code: string) => inviteLink(code);

function cached(userId: string): InviteStatus | null {
  try { const v = JSON.parse(localStorage.getItem(`${KEY}:${userId}`) ?? "null"); return v ? parseInviteStatus(toServer(v)) : null; } catch { return null; }
}
const toServer = (s: InviteStatus) => ({ invites: s.invites, kept: s.kept, pro_code: s.superCode, pro_count: s.superCount, pro_pending: s.superPending, pro_claimed: s.superClaimed, pro_until: s.superFreeUntil });

let inflight: Promise<InviteStatus | null> | null = null;
/** Ask the server (signed in and online), else answer what this device last saw. */
export function loadInviteStatus(): Promise<InviteStatus | null> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const sb = await getSupabase();
      const user = useCloud.getState().user;
      if (!sb || !user) { useInviteStatus.setState({ userId: null, status: null }); return null; }
      const have = cached(user.id);
      if (have && useInviteStatus.getState().userId !== user.id) useInviteStatus.setState({ userId: user.id, status: have });
      const { data, error } = await sb.rpc("invite_status", { p_device: deviceId() });
      if (error) {
        if (isMissing(error)) { useInviteStatus.setState({ backend: "missing" }); rememberBackend("missing"); }
        return have;
      }
      const s = parseInviteStatus(data);
      if (!s) return have;
      const wasClaimed = useInviteStatus.getState().status?.superClaimed;
      useInviteStatus.setState({ backend: "ready", userId: user.id, status: s });
      rememberBackend("ready");
      try { localStorage.setItem(`${KEY}:${user.id}`, JSON.stringify(s)); } catch { /* storage full */ }
      // The free month just landed: Super status (energy, tutor limits, badge) reads it from the server.
      if (s.superClaimed && wasClaimed === false) void import("./superPlan").then((m) => m.refreshSuper()).catch(() => {});
      return s;
    } catch { return useInviteStatus.getState().status; } finally { inflight = null; }
  })();
  return inflight;
}
