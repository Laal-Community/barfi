// @vitest-environment jsdom
// Free and Super plans on screen: a used-up free plan shows the upsell with a button to Buy Super (calls and Text
// Barfi), free users see what is left, Super users never see a counter or a limit (only "Barfi is busy"), and the
// Buy Super page shows HesabPay as "Coming soon" with the WhatsApp-first warning and the one contact number.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const h = vi.hoisted(() => ({ notice: null as string | null, phase: "idle" }));
vi.mock("../../three/Live3D", () => ({ Live3D: () => <span data-testid="live3d" />, StillArt: () => null }));
vi.mock("./useTutor", () => ({
  useTutor: () => ({ view: { phase: h.phase, active: null, notice: h.notice, settings: { level: "beginner" }, caps: { configured: true, stt: true } }, start: vi.fn() }),
}));
vi.mock("../plan", async (orig) => ({ ...(await orig<typeof import("../plan")>()), fetchTutorPlan: async () => {} }));

import SuperBarfi from "./SuperBarfi";
import { TextBarfi } from "./TextBarfi";
import BuySuper from "../../screens/BuySuper";
import { TUTOR } from "../../i18n/tutor";
import { SUPER_TEXT } from "../../i18n/superPlan";
import { useStore } from "../../store";
import { useCloud } from "../../lib/supabase";
import { useTutorPlan } from "../plan";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLDivElement;
beforeEach(() => {
  localStorage.clear(); h.notice = null; h.phase = "idle";
  el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
  useStore.setState({ language: "fa", superUntil: 0 });
  useCloud.setState({ user: { id: "u1", email: "learner@example.com" } } as never);
  useTutorPlan.setState({ plan: null, call: null, chat: null, checkedAt: 0 });
});
afterEach(() => { act(() => root.unmount()); el.remove(); });
const $ = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const st = SUPER_TEXT.fa;
const freeQ = (remaining: number, limit: number) => ({ plan: "free" as const, remaining, limit, resetAt: Date.now() + 3600_000, callSeconds: 120 });

describe("tutor plans on screen", () => {
  const plusQ = (remaining: number, limit: number) => ({ plan: "plus" as const, remaining, limit, resetAt: Date.now() + 3600_000, callSeconds: 300, plusUntil: null });
  it("Barfi Plus: 5-minute calls with its own counter, and its own limit message", async () => {
    useTutorPlan.setState({ plan: "plus", call: plusQ(2, 2) });
    await act(async () => root.render(<SuperBarfi />));
    expect($("tutor-free-left")!.textContent).toBe(st.plusCallsLeft("۲"));
    expect(el.textContent).toContain(st.minutes("۵"));
    useTutorPlan.setState({ plan: "plus", call: plusQ(0, 2) });
    await act(async () => root.render(<SuperBarfi />));
    expect($("tutor-limit")!.textContent).toContain(st.plusCallLimitTitle);
  });
  it("Barfi Plus text chat: 15 a day with a counter, then the Plus limit", async () => {
    useTutorPlan.setState({ plan: "plus", chat: { ...plusQ(14, 15), kind: "chat" } });
    await act(async () => root.render(<TextBarfi tt={TUTOR.fa} uiLang="fa" chatLang="fa" onChatLang={() => {}} />));
    expect($("chat-free-left")!.textContent).toBe(st.plusMsgsLeft("۱۴"));
    useTutorPlan.setState({ plan: "plus", chat: { ...plusQ(0, 15), kind: "chat" } });
    await act(async () => root.render(<TextBarfi tt={TUTOR.fa} uiLang="fa" chatLang="fa" onChatLang={() => {}} />));
    expect($("chat-limit")!.textContent).toContain(st.plusChatLimitTitle);
  });
  it("free call used: upsell with Get Barfi Super → Buy Super", async () => {
    const onBuy = vi.fn();
    useTutorPlan.setState({ plan: "free", call: freeQ(0, 1) });
    await act(async () => root.render(<SuperBarfi onBuySuper={onBuy} />));
    expect($("tutor-limit")!.textContent).toContain(st.callLimitTitle);
    expect($("tutor-start")).toBeNull();
    await act(async () => $("get-super")!.click());
    expect(onBuy).toHaveBeenCalled();
  });
  it("free: shows calls left and the 2-minute length", async () => {
    useTutorPlan.setState({ plan: "free", call: freeQ(1, 1) });
    await act(async () => root.render(<SuperBarfi />));
    expect($("tutor-free-left")!.textContent).toBe(st.callsLeft("۱"));
    expect(el.textContent).toContain(st.minutes("۲"));
  });
  it("Super: 5 minutes, no counter; a used-up Super plan says only 'busy'", async () => {
    useTutorPlan.setState({ plan: "super", call: { plan: "super", superUntil: null }, chat: { plan: "super", superUntil: null } });
    h.phase = "error"; h.notice = "busy";
    await act(async () => root.render(<SuperBarfi />));
    expect(el.textContent).toContain(st.minutes("۵"));
    expect($("tutor-free-left")).toBeNull();
    expect($("tutor-limit")).toBeNull();
    expect(el.textContent).toContain(st.superBusy);
  });
  it("Text Barfi: the server's limit answer shows the upsell; free messages left are shown", async () => {
    const onBuy = vi.fn();
    useTutorPlan.setState({ plan: "free", chat: freeQ(3, 5) });
    const ask = vi.fn(async () => ({ ok: false as const, problem: "limit" as const }));
    await act(async () => root.render(<TextBarfi tt={TUTOR.fa} uiLang="fa" chatLang="fa" onChatLang={() => {}} onBuySuper={onBuy} ask={ask} />));
    expect($("chat-free-left")!.textContent).toBe(st.msgsLeft("۳"));
    const ta = $("chat-input") as HTMLTextAreaElement;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(ta, "hi"); ta.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => $("chat-send")!.click());
    expect($("chat-limit")!.textContent).toContain(st.chatLimitTitle);
    await act(async () => $("get-super")!.click());
    expect(onBuy).toHaveBeenCalled();
  });
  it("Text Barfi as Super: used up → only 'Barfi is busy', no counter or upsell", async () => {
    useTutorPlan.setState({ plan: "super", chat: { plan: "super", superUntil: null } });
    const ask = vi.fn(async () => ({ ok: false as const, problem: "super-busy" as const }));
    await act(async () => root.render(<TextBarfi tt={TUTOR.fa} uiLang="fa" chatLang="fa" onChatLang={() => {}} ask={ask} />));
    expect($("chat-free-left")).toBeNull();
    const ta = $("chat-input") as HTMLTextAreaElement;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(ta, "hi"); ta.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => $("chat-send")!.click());
    expect($("chat-problem")!.textContent).toContain(st.superBusy);
    expect($("chat-limit")).toBeNull();
  });
});

describe("Buy Super page", () => {
  it("one clear path: price, Afghanistan only, 3 steps (WhatsApp first with the message filled in, the number), HesabPay soon", async () => {
    await act(async () => root.render(<BuySuper onBack={() => {}} />));
    expect($("super-price")!.textContent).toBe(st.price("۹۹"));
    expect($("super-af-only")).toBeNull();
    const steps = el.querySelectorAll(".bs-steps > li");
    expect(steps.length).toBe(3);
    expect($("super-warning")!.textContent).toBe(st.steps[0]);
    // the WhatsApp chat opens with the purchase message filled in (plan, account email, price)
    const wa = (steps[0].querySelector('[data-testid="super-whatsapp"]') as HTMLAnchorElement).href;
    expect(wa.startsWith("https://wa.me/93787356841?text=")).toBe(true);
    expect(decodeURIComponent(wa.split("?text=")[1])).toContain("سوپر برفی");
    expect(steps[1].textContent).toContain("+93 787 356 841");
    expect($("hesabpay-soon")!.getAttribute("aria-disabled")).toBe("true");
    expect($("hesabpay-soon")!.textContent).toBe(st.hesabpaySoon);
    expect(el.textContent).not.toMatch(/ads|اعلان/i);
  });
  it("the Iran switch: special toman price, the bank card, receipt note and the Iran WhatsApp; Plus in Iran too", async () => {
    localStorage.setItem("barfi.superRegion", "af");
    await act(async () => root.render(<BuySuper onBack={() => {}} />));
    expect($("super-iran")).toBeNull();
    await act(async () => $("region-ir")!.click());
    expect(localStorage.getItem("barfi.superRegion")).toBe("ir");
    expect($("plan-pick")).not.toBeNull();
    expect($("discount-input")).toBeNull();
    // the comparison is shown in Iran too, with toman prices
    expect($("plan-compare")!.textContent).toContain("۳۹۹٬۰۰۰");
    expect($("plan-compare")!.textContent).toContain("۱۹۹٬۰۰۰");
    expect($("plan-compare")!.textContent).not.toContain("افغانی");
    expect($("hesabpay-soon")).toBeNull();
    expect($("super-iran-price")!.textContent).toContain("۳۹۹٬۰۰۰");
    expect($("super-iran-price")!.textContent).toContain("۴۴۱٬۱۴۴");
    expect($("super-iran-card")!.textContent).toContain("6277601132256486".match(/\d{4}/g)!.join(""));
    expect($("super-iran-card")!.textContent).toContain("همایون محمدی");
    expect($("super-receipt")!.textContent).toBe(st.receipt);
    expect(($("super-iran-whatsapp") as HTMLAnchorElement).href).toBe("https://wa.me/989224003487");
    // Barfi Plus in Iran: 199,000 toman, regular 218,344 struck through
    await act(async () => $("plan-plus")!.click());
    expect($("super-iran-price")!.textContent).toContain("۱۹۹٬۰۰۰");
    expect($("super-iran-price")!.textContent).toContain("۲۱۸٬۳۴۴");
    expect($("plus-details")).not.toBeNull();
    await act(async () => $("plan-super")!.click());
    await act(async () => $("region-af")!.click());
    expect($("super-credit")).not.toBeNull();
  });
  it("RTL strings exist in fa, ps and en; Barfi is never بارفی", () => {
    const all = JSON.stringify(SUPER_TEXT, (_k, v) => (typeof v === "function" ? v("X") : v));
    expect(all).not.toContain("بارفی");
    for (const l of ["fa", "ps", "en"] as const) { expect(SUPER_TEXT[l].warning.length).toBeGreaterThan(20); expect(SUPER_TEXT[l].steps.length).toBe(3); }
  });
});
