// One Super status for the whole app: when the server says a learner is Super (an admin added them, or they bought it),
// energy is unlimited and the tutor shows the Super plan; when it ends (expired/removed) both go back to free.
// The server side of the same rule (barfi_super_until → tutor_quota + my_super) is in supabase/super_barfi.sql.test.ts.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useStore, plusOf, noPaid } from "../store";
import { applySuperUntil, applyTutorPlan, adsEnabled, isSuper, superUntilOf, SUPER_CONTACT_PHONE, SUPER_CONTACT_PHONE_DISPLAY, SUPER_WHATSAPP_URL, SUPER_PRICE_AFN } from "./superPlan";
import { canAnswer, spendEnergy } from "./energy";
import { noteQuota, useTutorPlan, callMinutes } from "../tutor/plan";

const NO_END = 253402300799000;
beforeEach(() => { useStore.getState().setPaid(noPaid()); useStore.getState().setSuperUntil(0); useTutorPlan.setState({ plan: null, call: null, chat: null, checkedAt: 0 }); });

describe("Barfi Super: one status", () => {
  it("an admin-added learner (server: plan super, no end) gets unlimited energy and the Super tutor plan at once", () => {
    expect(isSuper()).toBe(false);
    const empty = { value: 0, at: Date.now() };
    expect(canAnswer(empty, Date.now(), plusOf(useStore.getState()))).toBe(false);
    noteQuota("chat", { plan: "super", superUntil: NO_END }); // what api/tutor.ts answers for an admin-added Super user
    expect(isSuper()).toBe(true);
    expect(plusOf(useStore.getState())).toBe(true);
    expect(canAnswer(empty, Date.now(), plusOf(useStore.getState()))).toBe(true);
    expect(spendEnergy({ value: 5, at: Date.now() }, 3, Date.now(), plusOf(useStore.getState())).value).toBe(5);
    expect(useTutorPlan.getState()).toMatchObject({ plan: "super", call: { plan: "super" }, chat: { plan: "super" } });
    expect(callMinutes(useTutorPlan.getState().call)).toBe(5);
    expect(adsEnabled()).toBe(false); // if ads ever exist, Super users see none
  });
  it("an expired or removed grant (server says free) ends unlimited energy", () => {
    applySuperUntil(Date.now() + 86_400_000);
    expect(isSuper()).toBe(true);
    applyTutorPlan({ plan: "free" });
    expect(isSuper()).toBe(false);
    expect(adsEnabled()).toBe(true);
    noteQuota("call", { plan: "free", remaining: 1, limit: 1, resetAt: 0, callSeconds: 120 });
    expect(callMinutes(useTutorPlan.getState().call)).toBe(2);
  });
  it("an end date in the past is not Super; Super bought in the app counts too", () => {
    applySuperUntil(Date.now() - 1000);
    expect(isSuper()).toBe(false);
    useStore.getState().setPaid({ ...noPaid(), plusUntil: Date.now() + 1000_000 });
    expect(isSuper()).toBe(true);
    expect(superUntilOf(useStore.getState())).toBeGreaterThan(Date.now());
  });
  it("my_super from the server is applied (refreshSuper)", async () => {
    vi.resetModules();
    vi.doMock("./supabase", async (orig) => ({ ...(await orig<typeof import("./supabase")>()), getSupabase: async () => ({ rpc: async () => ({ data: { until: NO_END, active: true }, error: null }) }) }));
    const sp = await import("./superPlan");
    const st = await import("../store");
    const sb = await import("./supabase");
    sb.useCloud.setState({ user: { id: "u", email: "a@b.c" } } as never);
    await sp.refreshSuper();
    expect(st.useStore.getState().superUntil).toBe(NO_END);
    vi.doUnmock("./supabase");
  });
  it("the contact number lives in one constant, shown spaced, with its WhatsApp link; the price is the existing one", () => {
    expect(SUPER_CONTACT_PHONE).toBe("+93787356841");
    expect(SUPER_CONTACT_PHONE_DISPLAY).toBe("+93 787 356 841");
    expect(SUPER_WHATSAPP_URL).toBe("https://wa.me/93787356841");
    expect(SUPER_PRICE_AFN).toBe(50);
  });
});
