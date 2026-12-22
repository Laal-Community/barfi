// Tests run in Node: give them a small in-memory localStorage so the store can persist.
class MemoryStorage implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}
if (typeof globalThis.localStorage === "undefined") (globalThis as { localStorage: Storage }).localStorage = new MemoryStorage();

// The app's clock (lib/clock) normally counts elapsed time on a monotonic counter that ignores changes to the device
// clock. Most tests move the clock with vi.setSystemTime / fake timers and expect the app to follow it, so by default
// the counter follows Date.now() here. Tests of the clock itself install their own fake source (src/lib/clock.test.ts).
import { setClockSource } from "../lib/clock";
setClockSource({ wall: () => Date.now(), mono: () => Date.now(), session: () => "test", sleepy: false });
