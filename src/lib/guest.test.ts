import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authGate, needsGuest, startGuest, endGuest, readBaseline, useGuest, mayAsk, markAsked, lastAsked, probeCloud,
  hasSavedSession, GUEST_KEY, PROMPT_GAP, type GateInput,
} from "./guest";
import { mergeGuest } from "./guestMerge";
import { reconcile } from "./offlineQueue";
import { mergeProgress, parseProgress } from "./progress";
import type { SyncedProgress } from "../store";

const g = (p: Partial<GateInput> = {}): GateInput => ({ cloud: true, checked: true, signedIn: false, guest: false, online: true, savedSession: false, unreachable: false, ...p });

describe("guest mode gate", () => {
  it("keeps the sign-in gate online", () => {
    expect(authGate(g())).toBe("signin");
    expect(authGate(g({ checked: false }))).toBe("loading");
    expect(needsGuest(g())).toBe(false);
  });
  it("opens the app as a guest offline, even on the very first open", () => {
    expect(authGate(g({ online: false, checked: false }))).toBe("app");
    expect(needsGuest(g({ online: false, checked: false }))).toBe(true);
    expect(authGate(g({ online: false }))).toBe("app");
  });
  it("waits for a saved session offline before deciding (it may still sign in)", () => {
    expect(authGate(g({ online: false, checked: false, savedSession: true }))).toBe("loading");
    expect(authGate(g({ online: false, checked: true, savedSession: true }))).toBe("app");
  });
  it("opens as a guest when the sign-in server cannot be reached", () => {
    expect(authGate(g({ unreachable: true }))).toBe("app");
    expect(needsGuest(g({ unreachable: true }))).toBe(true);
  });
  it("a guest stays in the app when back online; a signed-in learner and a build without cloud are never gated", () => {
    expect(authGate(g({ guest: true }))).toBe("app");
    expect(needsGuest(g({ guest: true, online: false }))).toBe(false);
    expect(authGate(g({ signedIn: true }))).toBe("app");
    expect(needsGuest(g({ signedIn: true, online: false }))).toBe(false);
    expect(authGate(g({ cloud: false }))).toBe("app");
    expect(needsGuest(g({ cloud: false, online: false }))).toBe(false);
  });
});

describe("guest flag and baseline", () => {
  afterEach(() => { endGuest(); localStorage.clear(); });
  it("keeps the first snapshot and clears on endGuest", () => {
    startGuest({ xp: 40, gems: { earned: 5, spent: 1 }, history: { "2026-12-19": 40 } });
    startGuest({ xp: 90, gems: { earned: 9, spent: 1 } });
    expect(useGuest.getState().guest).toBe(true);
    expect(readBaseline()).toMatchObject({ xp: 40, gemsEarned: 5, gemsSpent: 1, history: { "2026-12-19": 40 } });
    endGuest();
    expect(readBaseline()).toBeNull();
    expect(localStorage.getItem(GUEST_KEY)).toBeNull();
    expect(useGuest.getState().guest).toBe(false);
  });
  it("knows whether a session may be saved", () => {
    expect(hasSavedSession()).toBe(false);
    localStorage.setItem("barfi-auth", "{}");
    expect(hasSavedSession()).toBe(true);
  });
  it("asks again only after the gap", () => {
    expect(mayAsk(1000, 0)).toBe(true);
    expect(mayAsk(1000 + PROMPT_GAP - 1, 1000)).toBe(false);
    expect(mayAsk(1000 + PROMPT_GAP, 1000)).toBe(true);
    markAsked(5000);
    expect(lastAsked()).toBe(5000);
  });
  it("probes the sign-in server for real connectivity", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "k");
    const ok = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await probeCloud(ok as unknown as typeof fetch)).toBe(true);
    expect(String((ok.mock.calls[0] as unknown[])[0])).toBe("https://x.supabase.co/auth/v1/health");
    expect(await probeCloud((async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch)).toBe(false);
    expect(await probeCloud((async () => new Response("", { status: 503 })) as unknown as typeof fetch)).toBe(false);
    vi.unstubAllEnvs();
  });
});

const P = (p: Partial<SyncedProgress>): SyncedProgress => parseProgress(p);
const base0 = { since: 0, xp: 0, gemsEarned: 0, gemsSpent: 0, perfectLessons: 0, wordsLearned: 0, questsClaimed: 0, history: {} };

describe("merging a guest into an account", () => {
  const guest = P({
    language: "ps", course: "en", completed: ["en-1", "en-2"], xp: 30, history: { "2026-12-20": 30 }, today: { date: "2026-12-20", xp: 30 },
    streak: { count: 1, last: "2026-12-20" }, gems: { earned: 6, spent: 0 }, wordsLearned: 8, profile: { name: "Guest", level: null, reason: null, goal: 1 }, updatedAt: 9000,
  });
  const account = P({
    language: "fa", course: "code", completed: ["code-1"], xp: 500, history: { "2026-12-19": 50, "2026-12-20": 10 }, today: { date: "2026-12-20", xp: 10 },
    streak: { count: 10, last: "2026-12-19" }, bestStreak: 12, gems: { earned: 100, spent: 40 }, wordsLearned: 20,
    profile: { name: "Wali", level: 0, reason: 1, goal: 2 }, updatedAt: 1000,
  });

  it("adds the guest's XP and gems to the account instead of keeping only the larger", () => {
    const m = mergeGuest(guest, account, base0);
    expect(m.xp).toBe(530);
    expect(m.history["2026-12-20"]).toBe(40);
    expect(m.history["2026-12-19"]).toBe(50);
    expect(m.today).toEqual({ date: "2026-12-20", xp: 40 });
    expect(m.gems).toEqual({ earned: 106, spent: 40 });
    expect(m.wordsLearned).toBe(28);
    expect(new Set(m.completed)).toEqual(new Set(["en-1", "en-2", "code-1"]));
    // A plain merge would have lost the guest's 30 XP.
    expect(mergeProgress(guest, account).xp).toBe(500);
  });
  it("continues the account's streak through the guest's days and keeps the account's profile", () => {
    const m = mergeGuest(guest, account, base0);
    expect(m.streak).toEqual({ count: 11, last: "2026-12-20" });
    expect(m.bestStreak).toBe(12);
    expect(m.profile?.name).toBe("Wali");
    expect(m.language).toBe("ps");
    expect(m.course).toBe("en");
  });
  it("never counts twice what the device already held before guest mode (an older copy of the same account)", () => {
    // The device held the account's 500 XP, then earned 30 as a guest. The cloud still has 500.
    const device = { ...guest, xp: 530, history: { "2026-12-19": 50, "2026-12-20": 40 }, gems: { earned: 106, spent: 40 } };
    const b = { ...base0, xp: 500, gemsEarned: 100, gemsSpent: 40, history: { "2026-12-19": 50, "2026-12-20": 10 } };
    const m = mergeGuest(device, account, b);
    expect(m.xp).toBe(530);
    expect(m.history).toEqual({ "2026-12-19": 50, "2026-12-20": 40 });
    expect(m.gems).toEqual({ earned: 106, spent: 40 });
  });
  it("with the offline queue applied afterwards, still counts each run once", () => {
    const m = reconcile(mergeGuest(guest, account, base0), [{ id: "s1", day: "2026-12-20", item: "en-2", xp: 30, at: 9000 }]);
    expect(m.xp).toBe(530);
    expect(m.history["2026-12-20"]).toBe(40);
  });
  it("a new account (no cloud copy) takes the guest's progress as it is", () => {
    expect(mergeGuest(guest, null, base0)).toBe(guest);
  });
  it("an account with no streak takes the guest's", () => {
    const m = mergeGuest(guest, { ...account, streak: { count: 0, last: "" } }, base0);
    expect(m.streak).toEqual({ count: 1, last: "2026-12-20" });
  });
});
