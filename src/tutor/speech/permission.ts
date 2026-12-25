// Microphone permission on the website, with clear states for the UI. The microphone is asked for only from a
// learner's tap (the browser shows its own prompt); the test stream is closed at once so the browser's "mic in use"
// indicator does not stay on (recognition opens its own stream while it listens).
import type { MicPermission } from "../types";
import { detectCapabilities } from "./env";

/** Why the microphone is (not) available, in words the UI can turn into a message. */
export type MicState =
  | "granted"
  | "prompt"        // not asked yet (or the browser will ask again)
  | "denied"        // the learner or the site settings blocked it: show how to allow it in the browser
  | "no-device"     // no microphone found
  | "busy"          // another app holds the microphone
  | "insecure"      // page not on https: the browser will not offer the microphone
  | "unsupported"   // no getUserMedia at all
  | "unknown";

export interface MicRequestResult { ok: boolean; state: MicState }

type PermStatus = { state: string; onchange: (() => void) | null; addEventListener?: (t: "change", f: () => void) => void; removeEventListener?: (t: "change", f: () => void) => void };
type Nav = { permissions?: { query(d: { name: string }): Promise<PermStatus> }; mediaDevices?: { getUserMedia(c: MediaStreamConstraints): Promise<{ getTracks(): { stop(): void }[] }> } };
const nav = (): Nav | undefined => (globalThis as unknown as { navigator?: Nav }).navigator;

/** The browser's answer as the contract's MicPermission (permissions API; "unknown" where there is none). */
export async function queryMicPermission(): Promise<MicPermission> {
  try {
    const p = await nav()?.permissions?.query({ name: "microphone" });
    const s = p?.state;
    return s === "granted" || s === "denied" || s === "prompt" ? s : "unknown";
  } catch { return "unknown"; } // Firefox < 2023 / Safari < 16 throw for "microphone"
}

/** Calls back whenever the learner changes the permission in the browser (where the permissions API allows). */
export async function watchMicPermission(f: (p: MicPermission) => void): Promise<() => void> {
  try {
    const p = await nav()?.permissions?.query({ name: "microphone" });
    if (!p) return () => {};
    const on = () => f(p.state === "granted" || p.state === "denied" || p.state === "prompt" ? p.state : "unknown");
    if (p.addEventListener) { p.addEventListener("change", on); return () => p.removeEventListener?.("change", on); }
    p.onchange = on;
    return () => { if (p.onchange === on) p.onchange = null; };
  } catch { return () => {}; }
}

/** getUserMedia error name -> state. */
export function micStateFromError(e: unknown): MicState {
  const name = (e as { name?: string } | null)?.name ?? "";
  switch (name) {
    case "NotAllowedError": case "PermissionDeniedError": case "SecurityError": return "denied";
    case "NotFoundError": case "DevicesNotFoundError": case "OverconstrainedError": return "no-device";
    case "NotReadableError": case "TrackStartError": case "AbortError": return "busy";
    case "TypeError": return "insecure";
    default: return "unknown";
  }
}

/** Ask for the microphone (call from a tap). Never keeps the stream open. */
export async function requestMicrophone(): Promise<MicRequestResult> {
  const caps = detectCapabilities();
  if (!caps.secureContext) return { ok: false, state: "insecure" };
  const md = nav()?.mediaDevices;
  if (!md?.getUserMedia) return { ok: false, state: "unsupported" };
  try {
    const s = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } as MediaTrackConstraints });
    s.getTracks().forEach((t) => t.stop());
    return { ok: true, state: "granted" };
  } catch (e) { return { ok: false, state: micStateFromError(e) }; }
}

/** The current state without asking (no prompt shown). */
export async function currentMicState(): Promise<MicState> {
  const caps = detectCapabilities();
  if (!caps.secureContext) return "insecure";
  if (!caps.getUserMedia) return "unsupported";
  const p = await queryMicPermission();
  return p === "unknown" ? "unknown" : p;
}
