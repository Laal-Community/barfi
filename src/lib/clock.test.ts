// Server-trusted time on the device (lib/clock): changing the phone's clock, online or offline, grants nothing.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyServerTime, clockToday, clockWasChanged, isTrusted, monoNow, now, resetClock, setClockSource, stamp, JUMP_MS, type ClockSource } from "./clock";
import { useStore, energyOf, plusOf, streakNow } from "../store";
import { serverCorrections } from "./serverTime";
import { syncedOf } from "../store";

const H = 3_600_000, D = 24 * H;
/** A phone: its settings clock (wall), a monotonic counter (mono) and the boot it belongs to. */
function phone(start: number, opts: { sleepy?: boolean } = {}) {
  const p = { wall: start, mono: 1_000, boot: "boot-1" };
  const src: ClockSource = { wall: () => p.wall, mono: () => p.mono, session: () => p.boot, sleepy: opts.sleepy ?? false };
  return {
    p, src,
    /** Real time passes: both the clock and the counter move. */
    pass(ms: number) { p.wall += ms; p.mono += ms; },
    /** The learner changes the clock in the settings: only the wall clock moves. */
    setClock(ms: number) { p.wall += ms; },
    reboot() { p.boot = `boot-${Number(p.boot.slice(5)) + 1}`; p.mono = 500; },
  };
}
const TZ = process.env.TZ;
// Kabul (UTC+4:30, no daylight saving): Fri 25 Dec 2026 23:59 = 19:29 UTC; Sat 26 Dec 00:00 = 19:30 UTC.
const FRI_2359 = Date.UTC(2026, 11, 25, 19, 29);
const SAT_0000 = Date.UTC(2026, 11, 25, 19, 30);

let ph: ReturnType<typeof phone>;
/** The server answers with its real time, instantly. */
const serverSays = (t: number, id: string | null = "anchor-1") => { const m = monoNow(); expect(applyServerTime(t, m, m, id)).toBe(true); };

beforeEach(() => {
  process.env.TZ = "Asia/Kabul";
  resetClock();
  ph = phone(FRI_2359 - 10 * H);
  setClockSource(ph.src);
});
afterEach(() => {
  process.env.TZ = TZ;
  resetClock();
  setClockSource({ wall: () => Date.now(), mono: () => Date.now(), session: () => "test", sleepy: false });
});

describe("online (anchored to the server)", () => {
  it("follows the server, not the phone: moving the clock forward or back changes nothing", () => {
    ph.setClock(-3 * H); // the phone was 3 h slow to begin with
    serverSays(FRI_2359 - 10 * H);
    expect(isTrusted()).toBe(true);
    ph.setClock(+2 * D);
    expect(now()).toBe(FRI_2359 - 10 * H);
    expect(clockToday()).toBe("2026-12-25");
    expect(clockWasChanged()).toBe(true);
    ph.setClock(-5 * D);
    ph.pass(H);
    expect(now()).toBe(FRI_2359 - 9 * H);
  });

  it("the Saturday boundary is the server's Kabul midnight: Friday 23:59 is Friday, 00:00 is Saturday", () => {
    serverSays(FRI_2359 - 10 * H);
    ph.pass(10 * H);
    expect(clockToday()).toBe("2026-12-25");
    ph.pass(SAT_0000 - FRI_2359);
    expect(clockToday()).toBe("2026-12-26");
  });

  it("survives closing the app on Android (same boot), not a reboot", () => {
    serverSays(FRI_2359 - 10 * H);
    ph.pass(2 * H); ph.setClock(+D);
    resetClock({ keepStorage: true }); // the app was closed and opened again: the anchor is read back
    setClockSource(ph.src);
    expect(isTrusted()).toBe(true);
    expect(now()).toBe(FRI_2359 - 8 * H);
    ph.reboot();
    expect(isTrusted()).toBe(false);
  });

  it("a slow answer is not precise enough to anchor to", () => {
    const m0 = monoNow(); ph.pass(30_000);
    expect(applyServerTime(FRI_2359, m0, monoNow())).toBe(false);
    expect(isTrusted()).toBe(false);
  });
});

describe("offline (provisional)", () => {
  it("ignores clock changes made while the app runs", () => {
    const t0 = now();
    ph.setClock(+D);
    expect(now()).toBe(t0);
    ph.setClock(-3 * D);
    ph.pass(H);
    expect(now()).toBe(t0 + H);
    expect(clockWasChanged()).toBe(true);
  });

  it("never goes back before the last server time, even after a reboot with the clock set back", () => {
    serverSays(FRI_2359 - 10 * H);
    ph.reboot();
    ph.setClock(-10 * D);
    expect(now()).toBeGreaterThanOrEqual(FRI_2359 - 10 * H);
  });

  it("a small drift is fine; only jumps over the limit are ignored", () => {
    const t0 = now();
    ph.setClock(JUMP_MS - 1_000);
    expect(now()).toBe(t0);
    expect(clockWasChanged()).toBe(false);
  });

  it("on the web, a jump forward after the page slept is believed provisionally (the server checks it later)", () => {
    const web = phone(FRI_2359 - 10 * H, { sleepy: true });
    setClockSource(web.src);
    const t0 = now();
    web.setClock(+8 * H); // the counter paused while the laptop slept
    expect(now()).toBe(t0); // not hidden: ignored
    // markHidden happens through the page's visibility events; here we call it as the listener would.
    return import("./clock").then((c) => { c.markHidden(); expect(now()).toBe(t0 + 8 * H); expect(isTrusted()).toBe(false); });
  });

  it("stamps offline runs with the counter, and with the anchor when there is one", () => {
    const a = stamp();
    expect(a).toMatchObject({ s: "boot-1", a: null, prov: true });
    serverSays(FRI_2359 - 10 * H, "anc-9");
    ph.pass(5_000);
    expect(stamp()).toMatchObject({ s: "boot-1", a: "anc-9", prov: false, m: a.m + 5_000 });
  });
});

describe("the store grants nothing for a changed clock", () => {
  beforeEach(() => { useStore.getState().reset(); });

  it("energy does not refill when the clock jumps forward (online or offline)", () => {
    serverSays(FRI_2359 - 10 * H);
    useStore.setState({ energy: { value: 0, at: now() } });
    ph.setClock(+6 * H);
    expect(energyOf(useStore.getState())).toBe(0);
    ph.pass(72 * 60_000); // 72 real minutes: 2 points back (one every 36 minutes)
    expect(energyOf(useStore.getState())).toBe(2);
    // Offline from the start (no anchor in this session): a clock change while the app runs refills nothing either.
    resetClock(); ph.setClock(-6 * H); setClockSource(ph.src);
    useStore.setState({ energy: { value: 0, at: now() } });
    ph.setClock(+6 * H);
    expect(energyOf(useStore.getState())).toBe(0);
  });

  it("a lesson after moving the clock to tomorrow counts for today; the streak grows once", () => {
    serverSays(FRI_2359 - 10 * H);
    const run = (id: string) => useStore.getState().finishRun({ sessionId: id, kind: "lesson", itemId: `it-${id}`, course: "code", passed: true, correct: 5, answered: 5, mistakes: 0, maxCombo: 5, comboBonus: 0 });
    run("a");
    expect(useStore.getState().streak).toEqual({ count: 1, last: "2026-12-25" });
    ph.setClock(+D);
    run("b");
    expect(useStore.getState().streak).toEqual({ count: 1, last: "2026-12-25" });
    expect(streakNow(useStore.getState())).toBe(1);
    // Real time reaches Saturday: now it is a new day.
    ph.pass(SAT_0000 - FRI_2359 + 10 * H);
    run("c");
    expect(useStore.getState().streak).toEqual({ count: 2, last: "2026-12-26" });
  });

  it("Barfi Super does not last longer when the clock is set back", () => {
    serverSays(FRI_2359);
    useStore.setState({ paid: { userId: "u", gems: 0, plusUntil: FRI_2359 + H, checkedAt: 0 } });
    expect(plusOf(useStore.getState())).toBe(true);
    ph.pass(2 * H); ph.setClock(-5 * H);
    expect(plusOf(useStore.getState())).toBe(false);
  });

  it("the queued offline run carries its counter stamp for the server", () => {
    useStore.getState().finishRun({ sessionId: "q1", kind: "lesson", itemId: "x", course: "code", passed: true, correct: 1, answered: 1, mistakes: 0, maxCombo: 1, comboBonus: 0 });
    expect(useStore.getState().pendingRuns.at(-1)?.mono).toMatchObject({ s: "boot-1", prov: true });
  });

  it("the time zone changing on the phone moves the local day, but not the trusted moment", () => {
    serverSays(FRI_2359);
    const t = now();
    expect(clockToday()).toBe("2026-12-25");
    // Moving the phone to UTC+14 changes how the same trusted moment is read as a day (already Saturday there); the
    // server only accepts that new day 24 h after the change (barfi_today in 0016, tested in server_time.sql.test.ts).
    process.env.TZ = "Pacific/Kiritimati";
    expect(now()).toBe(t);
    expect(new Date(t).toLocaleDateString("en-CA", { timeZone: "Pacific/Kiritimati" })).toBe("2026-12-26");
    expect(new Date(t).toLocaleDateString("en-CA", { timeZone: "Asia/Kabul" })).toBe("2026-12-25");
  });
});

describe("after a save, the server's values come back quietly", () => {
  beforeEach(() => { useStore.getState().reset(); });
  it("takes the streak and energy the server kept; nothing when it kept everything", () => {
    const sent = { ...syncedOf(useStore.getState()), streak: { count: 9, last: "2026-12-27" }, energy: { value: 30, at: 5 } };
    expect(serverCorrections(sent, JSON.parse(JSON.stringify(sent)), sent)).toBeNull();
    const back = { ...JSON.parse(JSON.stringify(sent)), streak: { last: "2026-12-25", count: 4 }, energy: { value: 3, at: 4 } };
    expect(serverCorrections(sent, back, sent)).toEqual({ streak: { last: "2026-12-25", count: 4 }, energy: { value: 3, at: 4 } });
    // The learner changed the energy again meanwhile: the next save is checked instead.
    expect(serverCorrections(sent, back, { ...sent, energy: { value: 29, at: 6 } })).toEqual({ streak: { last: "2026-12-25", count: 4 } });
    // A broken answer changes nothing.
    expect(serverCorrections(sent, { streak: "x" }, sent)).toBeNull();
    expect(serverCorrections(sent, null, sent)).toBeNull();
  });
});
