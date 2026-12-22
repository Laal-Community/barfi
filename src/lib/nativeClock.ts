// The Android app's clock source (BarfiClockPlugin.java): SystemClock.elapsedRealtime() keeps counting across app
// restarts and while the phone sleeps, and nobody can change it from the settings. A session is one phone boot, so a
// server anchor (lib/clock) stays valid after the app is closed and reopened, until the phone reboots.
// Plugin calls are asynchronous, so the counter is read at start and on every resume and continued with
// performance.now() in between (the app is in the foreground then, so the two run together).
import { registerPlugin } from "@capacitor/core";
import { setClockSource, webSource, type ClockSource } from "./clock";

interface BarfiClockPlugin { now(): Promise<{ elapsed: number; boot: number }> }
const BarfiClock = registerPlugin<BarfiClockPlugin>("BarfiClock");

let base: { elapsed: number; perf: number; boot: number } | null = null;
const perf = () => performance.now();

/** A source built on one reading of the phone's counter. */
export function nativeSource(reading: { elapsed: number; boot: number }, perfNow = perf): ClockSource {
  const b = { elapsed: reading.elapsed, perf: perfNow(), boot: reading.boot };
  return {
    wall: () => Date.now(),
    mono: () => b.elapsed + Math.max(0, perfNow() - b.perf),
    session: () => `boot-${b.boot}`,
    sleepy: false,
  };
}

/** Read the counter and switch lib/clock to it. Older app shells without the plugin keep the web source. */
export async function refreshNativeClock(): Promise<boolean> {
  try {
    const r = await BarfiClock.now();
    if (!Number.isFinite(r?.elapsed) || !Number.isFinite(r?.boot) || r.boot < 0) { setClockSource(webSource); return false; }
    // A smaller reading in the same boot can't happen; a different boot starts a new session (old anchors no longer match).
    if (base && base.boot === r.boot && r.elapsed < base.elapsed) return false;
    base = { elapsed: r.elapsed, perf: perf(), boot: r.boot };
    setClockSource(nativeSource(r));
    return true;
  } catch { return false; }
}
