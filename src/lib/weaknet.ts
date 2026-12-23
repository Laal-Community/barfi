// Is the network weak right now? Then nothing on screen waits for a download: 3D characters show their picture at
// once (and the 3D comes in later only if it is already on the device), the splash and sign-in gate skip their 3D,
// and big background downloads hold off. Read from the browser's Network Information (data saver, a 2G/3G link, low
// bandwidth or a long round trip) and from what this session saw (a 3D download that took too long).
interface Conn { saveData?: boolean; effectiveType?: string; downlink?: number; rtt?: number; addEventListener?(t: string, f: () => void): void }
const conn = (): Conn | undefined => (typeof navigator !== "undefined" ? (navigator as Navigator & { connection?: Conn }).connection : undefined);

/** A download slower than this (ms) marks the network weak for the rest of the session. */
export const SLOW_MS = 4000;
const KEY = "barfi-net-slow";
let seenSlow = false;
try { seenSlow = sessionStorage.getItem(KEY) === "1"; } catch { /* no storage */ }

/** Whether these connection facts describe a weak network (pure, for tests). */
export function isWeak(c: Conn | undefined): boolean {
  if (!c) return false;
  if (c.saveData) return true;
  if (c.effectiveType && ["slow-2g", "2g", "3g"].includes(c.effectiveType)) return true;
  if (typeof c.downlink === "number" && c.downlink > 0 && c.downlink < 1) return true;
  if (typeof c.rtt === "number" && c.rtt > 600) return true;
  return false;
}

export function weakNet(): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return seenSlow || isWeak(conn());
}

/** Call with how long a download took: a slow one marks the network weak for this session. */
export function noteDownload(ms: number): void {
  if (ms < SLOW_MS || seenSlow) return;
  seenSlow = true;
  try { sessionStorage.setItem(KEY, "1"); } catch { /* no storage */ }
}
