// @vitest-environment jsdom
// Buy page with two plans: Super (99 AFN, its limits never shown) and Plus (49 AFN, its limits shown, keeps ads), the
// discount code box (server-checked, new price shown, never below 0, the WhatsApp message carries the code), and the
// comparison of free, Plus and Super.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const h = vi.hoisted(() => ({ answer: null as unknown, calls: [] as unknown[] }));
vi.mock("../three/Live3D", () => ({ Live3D: () => <span />, StillArt: () => null }));
vi.mock("../lib/discount", async (orig) => ({
  ...(await orig<typeof import("../lib/discount")>()),
  applyDiscount: async (code: string, plan: string) => { h.calls.push([code, plan]); return h.answer; },
}));
import BuySuper from "./BuySuper";
import { useStore } from "../store";
import { useCloud } from "../lib/supabase";
import { PLAN_TEXT } from "../i18n/plans";
import { SUPER_TEXT } from "../i18n/superPlan";
import { fd } from "../lib/text";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLDivElement;
const $ = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const click = (id: string) => act(() => { $(id)!.click(); });
const type = (id: string, v: string) => act(() => {
  const i = $(id) as HTMLInputElement;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(i, v);
  i.dispatchEvent(new Event("input", { bubbles: true }));
});
const submit = () => act(async () => { ($("discount-apply") as HTMLButtonElement).closest("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
const DIGITS = /[0-9۰-۹]/;

for (const lang of ["fa", "ps", "en"] as const) {
  describe(`Buy page (${lang})`, () => {
    const pt = PLAN_TEXT[lang], st = SUPER_TEXT[lang];
    beforeEach(() => {
      localStorage.clear(); localStorage.setItem("barfi.superRegion", "af");
      h.calls = []; h.answer = null;
      useStore.setState({ language: lang as never, superUntil: 0, barfiPlusUntil: 0 });
      useCloud.setState({ user: { id: "u1", email: "learner@example.com" } } as never);
      el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
      act(() => root.render(<BuySuper onBack={() => {}} />));
    });
    afterEach(() => { act(() => root.unmount()); el.remove(); act(() => useCloud.setState({ user: null } as never)); });

    it("Super details never show Super's limits; Plus details show Plus's limits and that it keeps ads", () => {
      expect($("super-details")!.textContent).not.toMatch(DIGITS);
      expect($("plus-details")).toBeNull();
      click("plan-plus");
      const plus = $("plus-details")!.textContent!;
      for (const b of pt.plusBenefits) expect(plus).toContain(b);
      expect(plus).toMatch(lang === "en" ? /60/ : /۶۰/);
      expect(plus).toMatch(lang === "en" ? /15 messages/ : /۱۵/);
      expect(plus).toMatch(lang === "en" ? /2 calls/ : /۲/);
      expect($("plus-ads")!.textContent).toBe(pt.plusAds);
      expect($("super-price")!.textContent).toBe(st.price(fd(49)));
    });
    it("the comparison has free, Plus and Super; Super's column has no limits (only its price)", () => {
      const rows = [...$("plan-compare")!.querySelectorAll("tbody tr")];
      expect(rows.length).toBe(pt.compareRows.length);
      const superCol = rows.slice(1).map((r) => r.lastElementChild!.textContent!).filter((t) => !/^—$/.test(t));
      // only the shield count (a gift, not a limit) is a number in Super's column
      expect(superCol.filter((t) => DIGITS.test(t)).length).toBe(1);
    });
    it("a code lowers the price, shows the old one, and goes into the WhatsApp message", async () => {
      click("plan-plus");
      h.answer = { ok: true, code: "NOWRUZ20", plan: "plus", kind: "percent", value: 20, list: 49, discount: 10, final: 39 };
      type("discount-input", "nowruz20");
      await submit();
      expect(h.calls).toEqual([["nowruz20", "plus"]]);
      expect($("discount-applied")!.textContent).toContain("NOWRUZ20");
      expect($("price-old")!.textContent).toContain(fd(49));
      expect($("super-price")!.textContent).toBe(st.price(fd(39)));
      const wa = decodeURIComponent(($("super-whatsapp") as HTMLAnchorElement).href.split("?text=")[1]);
      expect(wa).toContain("NOWRUZ20"); expect(wa).toContain("learner@example.com"); expect(wa).toContain(pt.plusName);
      click("discount-remove");
      expect($("super-price")!.textContent).toBe(st.price(fd(49)));
    });
    it("a code that makes it free shows 0, never below", async () => {
      h.answer = { ok: true, code: "GIFT", plan: "super", kind: "amount", value: 500, list: 99, discount: 99, final: 0 };
      type("discount-input", "GIFT"); await submit();
      expect($("super-price")!.textContent).toBe(st.price(fd(0)));
    });
    it("a free code with a length switches the plan on at once and says until when (0026)", async () => {
      click("plan-plus");
      h.answer = { ok: true, code: "PLUS30FREE", plan: "plus", kind: "percent", value: 100, list: 49, discount: 49, final: 0, grant: { unit: "days", count: 30 }, granted: { until: Date.UTC(2027, 1, 1, 12) } };
      type("discount-input", "PLUS30FREE"); await submit();
      expect($("discount-granted")!.textContent).toContain(pt.plusName);
      expect($("discount-granted")!.textContent).not.toBe(pt.code.grantedForever(pt.plusName));
      expect($("discount-tell")).toBeNull(); // nothing to say on WhatsApp
      expect($("discount-remove")).toBeNull();
    });
    it("a code with a length that still costs something shows the length", async () => {
      h.answer = { ok: true, code: "SUPER3M", plan: "super", kind: "percent", value: 20, list: 99, discount: 20, final: 79, grant: { unit: "months", count: 3 }, granted: null };
      type("discount-input", "SUPER3M"); await submit();
      expect($("discount-length")!.textContent).toBe(pt.code.forLength(pt.admin.codes.nMonths(fd(3), 3)));
      expect($("discount-granted")).toBeNull();
    });
    it("a refused code says why and keeps the price", async () => {
      for (const reason of ["not_found", "expired", "used_up", "wrong_plan", "already_used", "inactive"] as const) {
        h.answer = { ok: false, reason };
        type("discount-input", "OLDCODE"); await submit();
        expect($("discount-error")!.textContent).toBe(pt.code.reasons[reason]);
        expect($("super-price")!.textContent).toBe(st.price(fd(99)));
      }
    });
    it("switching plans clears a code applied for the other plan", async () => {
      h.answer = { ok: true, code: "NOWRUZ20", plan: "super", kind: "percent", value: 20, list: 99, discount: 20, final: 79 };
      type("discount-input", "NOWRUZ20"); await submit();
      expect($("super-price")!.textContent).toBe(st.price(fd(79)));
      click("plan-plus");
      expect($("discount-applied")).toBeNull();
      expect($("super-price")!.textContent).toBe(st.price(fd(49)));
    });
  });
}

describe("Buy page for a Plus learner", () => {
  beforeEach(() => {
    localStorage.clear(); localStorage.setItem("barfi.superRegion", "af"); localStorage.setItem("barfi.buyPlan", "plus");
    useStore.setState({ language: "en" as never, superUntil: 0, barfiPlusUntil: Date.now() + 86_400_000 * 10 });
    el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
    act(() => root.render(<BuySuper onBack={() => {}} />));
  });
  afterEach(() => { act(() => root.unmount()); el.remove(); useStore.setState({ barfiPlusUntil: 0 }); });
  it("says Plus is active, and still offers Super", () => {
    expect($("plus-active")!.textContent).toContain("Barfi Plus is active until");
    click("plan-super");
    expect($("plus-active")).toBeNull();
    expect(el.querySelector(".bs-cta")).not.toBeNull();
  });
});
