// The five-minute session clock. The SERVER stamps the start and the deadline (api/tutor.ts signs them into the
// session token and refuses turns after it); the app only displays how much is left. Elapsed time is never counted
// with an interval: every read is deadline - (wall clock + server offset), so the number stays right after the app
// was in the background, the screen slept or the page reloaded. The offset (server time minus this device's clock)
// is refreshed from every server answer, so a wrong phone clock does not matter either.

export const SESSION_SECONDS = 300;

export interface ServerStamp { serverNow: number; sentAt: number; receivedAt: number }

/** Server minus device clock, from one answer (half the round trip is assumed for the way back). */
export function offsetFrom({ serverNow, sentAt, receivedAt }: ServerStamp): number {
  return serverNow + (receivedAt - sentAt) / 2 - receivedAt;
}

/** Milliseconds left until the server's deadline, read now. Never negative. */
export function remainingMs(deadline: number, offset: number, deviceNow: number = Date.now()): number {
  return Math.max(0, deadline - (deviceNow + offset));
}

/** 0..1 of the session gone. */
export function progress(startedAt: number, deadline: number, offset: number, deviceNow: number = Date.now()): number {
  const total = Math.max(1, deadline - startedAt);
  return Math.min(1, Math.max(0, 1 - remainingMs(deadline, offset, deviceNow) / total));
}

/** "4:05" (minutes and seconds left, rounded up so 0:00 shows only when time is really up). */
export function formatClock(ms: number): string {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** When the tutor should start wrapping up (the server prompt also knows; this drives the "almost done" hint). */
export const WRAP_UP_MS = 40_000;
