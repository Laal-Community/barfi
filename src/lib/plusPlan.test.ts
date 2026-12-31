// Barfi Plus in the app: the plan (tierOf), what it shares with Super (perks) and what it does not (unlimited energy,
// no ads), twice the energy, the tutor's Plus answers, the shields that come with a plan, and the shop's shield prices.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useStore, plusOf, barfiPlusOf, perksOf, energyOf } from "../store";
import { tierOf, applyTutorPlan, adsEnabledFor, claimPlanShields } from "./superPlan";
import { maxEnergy, bonusCap, regenMs, energyAt, MAX_ENERGY, FULL_REFILL_MS, MAX_STORED_ENERGY } from "./energy";
import { PLAN_LIMITS, publicQuota, adsEnabledFor as serverAds, type Quota } from "../../api/_lib/tutor/plans";
import { PRODUCTS, planOfProduct, isProduct } from "../../api/_lib/pay";
import { PLUS_PRICE_AFN, SUPER_PRICE_AFN } from "./superPrice";
import { SHOP, itemById } from "./shop";
import { parseProgress, mergeProgress } from "./progress";
import { syncedOf } from "../store";
import { noteQuota, useTutorPlan, callMinutes, counted } from "../tutor/plan";

const DAY = 86_400_000;
const paid0 = { userId: null, gems: 0, plusUntil: 0, checkedAt: 0 };
const setPlan = (p: "free" | "plus" | "super" | "both") => useStore.setState({
  superUntil: p === "super" || p === "both" ? Date.now() + 30 * DAY : 0,
  barfiPlusUntil: p === "plus" || p === "both" ? Date.now() + 30 * DAY : 0, paid: paid0,
});
beforeEach(() => { useStore.getState().reset(); setPlan("free"); });
afterEach(() => setPlan("free"));

describe("the plan", () => {
  it("Plus is its own plan, never Super; Super wins when both run", () => {
    setPlan("plus"); let s = useStore.getState();
    expect([tierOf(s), plusOf(s), barfiPlusOf(s), perksOf(s)]).toEqual(["plus", false, true, true]);
    setPlan("super"); s = useStore.getState();
    expect([tierOf(s), plusOf(s), barfiPlusOf(s), perksOf(s)]).toEqual(["super", true, false, true]);
    setPlan("both"); expect(tierOf(useStore.getState())).toBe("super");
    setPlan("free"); s = useStore.getState();
    expect([tierOf(s), perksOf(s)]).toEqual(["free", false]);
  });
  it("Plus keeps ads; only Super removes them (app and server agree)", () => {
    expect([adsEnabledFor("free"), adsEnabledFor("plus"), adsEnabledFor("super")]).toEqual([true, true, false]);
    expect([serverAds("free"), serverAds("plus"), serverAds("super")]).toEqual([true, true, false]);
  });
  it("prices: Plus 49 AFN, Super 99 AFN, both sold by HesabPay later", () => {
    expect(PLUS_PRICE_AFN).toBe(49); expect(SUPER_PRICE_AFN).toBe(99);
    expect(PRODUCTS.bplus30).toMatchObject({ price: 49, plusDays: 30 });
    expect([planOfProduct("plus30"), planOfProduct("bplus30"), planOfProduct("gems100")]).toEqual(["super", "plus", null]);
    expect(isProduct("bplus30")).toBe(true);
  });
});

describe("twice the energy with Plus", () => {
  it("full is 60, combos to 65, a point every 18 minutes (full in the same 18 hours)", () => {
    expect([maxEnergy(), bonusCap(), regenMs()]).toEqual([30, 35, FULL_REFILL_MS / 30]);
    setPlan("plus");
    expect([maxEnergy(), bonusCap(), regenMs()]).toEqual([60, 65, FULL_REFILL_MS / 60]);
    const t = Date.now();
    expect(energyAt({ value: 0, at: t - FULL_REFILL_MS }, t).value).toBe(60);
    expect(energyAt({ value: 0, at: t - FULL_REFILL_MS / 2 }, t).value).toBe(30);
    setPlan("super"); expect(maxEnergy()).toBe(MAX_ENERGY); // Super: unlimited, nothing spent; the bar stays 30
  });
  it("a Plus learner starts lessons on 60; after Plus ends, extra energy comes down to the free bonus cap", () => {
    setPlan("plus");
    useStore.setState({ energy: { value: 60, at: Date.now() } });
    expect(energyOf(useStore.getState())).toBe(60);
    useStore.getState().spendEnergy(10);
    expect(energyOf(useStore.getState())).toBe(50);
    setPlan("free");
    expect(energyOf(useStore.getState())).toBe(35);
  });
  it("saved copies keep a Plus bar (up to 65)", () => {
    expect(MAX_STORED_ENERGY).toBe(65);
    const p = parseProgress({ ...syncedOf(useStore.getState()), energy: { value: 60, at: 5 } });
    expect(p.energy.value).toBe(60);
  });
});

describe("the tutor's Plus answers", () => {
  const q = (plan: Quota["plan"]): Quota => ({ ok: true, plan, kind: "chat", used: 3, limit: PLAN_LIMITS[plan].chatPerWindow, remaining: PLAN_LIMITS[plan].chatPerWindow - 3, resetAt: 1, callSeconds: PLAN_LIMITS[plan].callSeconds, superUntil: null, plusUntil: 99, source: "db" });
  it("Plus: 2 calls of 5 minutes and 15 messages a day, and its counts ARE shown; Super's never", () => {
    expect(PLAN_LIMITS.plus).toEqual({ callsPerDay: 2, callSeconds: 300, chatPerWindow: 15, chatWindow: "kabul-day" });
    expect(publicQuota(q("plus"))).toEqual({ plan: "plus", kind: "chat", remaining: 12, limit: 15, resetAt: 1, callSeconds: 300, plusUntil: 99 });
    expect(publicQuota(q("super"))).toEqual({ plan: "super", superUntil: null });
  });
  it("the app takes a Plus answer: Plus end stored, counters kept, 5-minute calls", () => {
    const pq = { ...publicQuota(q("plus")), plusUntil: Date.now() + DAY };
    noteQuota("chat", pq);
    expect(useStore.getState().barfiPlusUntil).toBeGreaterThan(Date.now());
    const chat = useTutorPlan.getState().chat;
    expect(counted(chat) && chat.remaining).toBe(12);
    noteQuota("call", { ...pq, kind: "call", remaining: 2, limit: 2 });
    expect(callMinutes(useTutorPlan.getState().call)).toBe(5);
    applyTutorPlan({ plan: "free" });
    expect(useStore.getState().barfiPlusUntil).toBe(0);
  });
});

describe("streak shields with a plan", () => {
  const grants = [{ id: "plan-super-1900000000000", plan: "super", freezes: 2, at: 1 }, { id: "plan-plus-1800000000000", plan: "plus", freezes: 1, at: 2 }];
  const rpc = (data: unknown) => ({ rpc: async () => ({ data, error: null }) });
  it("adds each grant once (Super 2, Plus 1), free of gems, up to the shield limit", async () => {
    useStore.setState({ freezes: 0 });
    const gems = useStore.getState().gems;
    expect(await claimPlanShields(rpc(grants.slice(0, 1)))).toBe(2);
    expect(useStore.getState().freezes).toBe(2);
    expect(await claimPlanShields(rpc(grants.slice(0, 1)))).toBe(0);
    expect(await claimPlanShields(rpc(grants))).toBe(1);
    expect(useStore.getState().freezes).toBe(3);
    expect(useStore.getState().gems).toEqual(gems);
    expect(useStore.getState().purchases.filter((p) => p.id.startsWith("plan-")).map((p) => p.price)).toEqual([0, 0]);
    useStore.setState({ freezes: 5 });
    expect(await claimPlanShields(rpc([{ id: "plan-super-2000000000000", freezes: 2, at: 3 }]))).toBe(0);
    expect(useStore.getState().freezes).toBe(5);
  });
  it("a grant applied on one device is not lost or doubled when progress merges with another", async () => {
    useStore.setState({ freezes: 1 });
    const before = syncedOf(useStore.getState());
    await claimPlanShields(rpc(grants.slice(0, 1)));
    const after = syncedOf(useStore.getState());
    const other = { ...before, updatedAt: (after.updatedAt ?? 0) + 1, streak: { ...before.streak, last: "2999-01-01" } };
    expect(mergeProgress(after, other).freezes).toBe(3); // the other device's streak kept, the 2 shields added once
    expect(mergeProgress(after, after).freezes).toBe(3);
  });
  it("ignores bad answers and a server without 0025", async () => {
    expect(await claimPlanShields({ rpc: async () => ({ data: null, error: { code: "PGRST202" } }) })).toBe(0);
    expect(await claimPlanShields(rpc([{ id: "x", freezes: 9 }]))).toBe(0);
  });
});

describe("shield prices (+50%)", () => {
  it("one shield 100 gems (was 50), three 240 (was 120)", () => {
    expect(itemById("freeze")?.price).toBe(100);
    expect(itemById("freeze-3")?.price).toBe(240);
    expect(SHOP.filter((x) => x.kind === "freeze").map((x) => x.price)).toEqual([100, 240]);
  });
});
