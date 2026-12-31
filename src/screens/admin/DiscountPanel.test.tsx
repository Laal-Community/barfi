// @vitest-environment jsdom
// Admin › Discount codes: create a code (percent or AFN, which plans, max uses, expiry, active), the per-code stats
// (uses, learners, waiting for payment, total discount, revenue, last used), turn off/on, edit, and the
// "run migration 0025" message. Admin › Super Barfi can now grant Plus too, and a paid grant reports the code used.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const h = vi.hoisted(() => ({ list: { ok: true, data: [] as unknown[] } as { ok: boolean; data?: unknown[]; error?: string }, saved: [] as unknown[], toggled: [] as unknown[], added: [] as unknown[], addAnswer: null as unknown, superList: [] as unknown[] }));
vi.mock("../../lib/adminDiscount", async (orig) => ({
  ...(await orig<typeof import("../../lib/adminDiscount")>()),
  adminCodeList: async () => h.list,
  adminCodeSave: async (a: unknown) => { h.saved.push(a); return { ok: true, data: null }; },
  adminCodeSetActive: async (c: string, on: boolean) => { h.toggled.push([c, on]); return { ok: true, data: null }; },
}));
vi.mock("../../lib/adminSuper", async (orig) => ({
  ...(await orig<typeof import("../../lib/adminSuper")>()),
  adminSuperList: async () => ({ ok: true, data: h.superList }),
  adminSuperAdd: async (a: unknown) => { h.added.push(a); return { ok: true, data: h.addAnswer }; },
}));
import DiscountPanel from "./DiscountPanel";
import SuperPanel from "./SuperPanel";
import { PLAN_TEXT } from "../../i18n/plans";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLDivElement;
const $ = (sel: string) => el.querySelector(sel) as HTMLElement | null;
const id = (t: string) => $(`[data-testid="${t}"]`);
const setValue = (node: HTMLElement, v: string) => act(() => {
  const proto = node instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(node, v);
  node.dispatchEvent(new Event("input", { bubbles: true })); node.dispatchEvent(new Event("change", { bubbles: true }));
});
const x = PLAN_TEXT.en.admin.codes;
const code = (p: Record<string, unknown>) => ({ code: "NOWRUZ20", kind: "percent", value: 20, plans: ["super", "plus"], max_uses: 50, expires_at: null, active: true, note: "Nowruz",
  created_by: "minanakwali@gmail.com", created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  uses: 3, users: 3, applied: 2, discount_total: 50, revenue: 197, last_used: "2026-12-31T10:00:00Z", ...p });
beforeEach(() => { el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); h.saved = []; h.toggled = []; h.added = []; h.addAnswer = null;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} }; });
afterEach(() => { act(() => root.unmount()); el.remove(); });
const render = (node: React.ReactNode) => act(async () => root.render(node));

describe("Admin › Discount codes", () => {
  it("shows every code's stats", async () => {
    h.list = { ok: true, data: [code({}), code({ code: "PLUS10", kind: "amount", value: 10, plans: ["plus"], max_uses: null, uses: 0, users: 0, applied: 0, discount_total: 0, revenue: 0, last_used: null, active: false })] };
    await render(<DiscountPanel lang="en" locale="en-GB" reload={0} retryText="Retry" loadingText="…" />);
    const s = (c: string, k: string) => $(`[data-testid="code-stats-${c}"] [data-testid="stat-${k}"]`)!.textContent;
    expect([s("NOWRUZ20", "uses"), s("NOWRUZ20", "users"), s("NOWRUZ20", "applied"), s("NOWRUZ20", "discount"), s("NOWRUZ20", "revenue")]).toEqual(["۳", "۳", "۲", "۵۰", "۱۹۷"]);
    expect(s("NOWRUZ20", "last")).not.toBe(x.never);
    expect(s("PLUS10", "last")).toBe(x.never);
    expect(id("code-NOWRUZ20")!.textContent).toContain(x.percentOff("۲۰"));
    expect(id("code-NOWRUZ20")!.textContent).toContain("Barfi Super, Barfi Plus");
    expect(id("code-PLUS10")!.textContent).toContain(x.afnOff("۱۰"));
    expect(id("code-PLUS10")!.textContent).toContain(x.off);
  });
  it("creates a code with its type, value, plans, max uses and expiry", async () => {
    h.list = { ok: true, data: [] };
    await render(<DiscountPanel lang="en" locale="en-GB" reload={0} retryText="Retry" loadingText="…" />);
    setValue(id("code-code")!, "nowruz20");
    act(() => { [...el.querySelectorAll<HTMLButtonElement>(".adm-seg button")].find((b) => b.textContent === x.amount)!.click(); });
    setValue(id("code-value")!, "15");
    act(() => { (id("code-plan-super") as HTMLInputElement).click(); }); // now Plus only
    setValue(id("code-max")!, "100");
    setValue(id("code-expires")!, "2027-03-21");
    await act(async () => { id("code-save")!.click(); });
    expect(h.saved).toEqual([{ p_code: "NOWRUZ20", p_kind: "amount", p_value: 15, p_plans: ["plus"], p_max_uses: 100, p_expires_at: "2027-03-21T19:29:59.000Z", p_active: true, p_note: null }]);
    expect(id("code-note")!.textContent).toBe(x.saved);
  });
  it("refuses a form with no plan", async () => {
    h.list = { ok: true, data: [] };
    await render(<DiscountPanel lang="en" locale="en-GB" reload={0} retryText="Retry" loadingText="…" />);
    setValue(id("code-code")!, "ABC"); setValue(id("code-value")!, "10");
    act(() => { (id("code-plan-super") as HTMLInputElement).click(); (id("code-plan-plus") as HTMLInputElement).click(); });
    await act(async () => { id("code-save")!.click(); });
    expect(h.saved).toEqual([]);
    expect(id("code-note")!.textContent).toBe(x.choosePlan);
  });
  it("turns a code off and on", async () => {
    h.list = { ok: true, data: [code({})] };
    await render(<DiscountPanel lang="en" locale="en-GB" reload={0} retryText="Retry" loadingText="…" />);
    await act(async () => { id("code-toggle-NOWRUZ20")!.click(); });
    expect(h.toggled).toEqual([["NOWRUZ20", false]]);
  });
  it("before migration 0025 says which file to run (fa)", async () => {
    h.list = { ok: false, error: "missing" };
    await render(<DiscountPanel lang="fa" locale="fa-AF" reload={0} retryText="x" loadingText="…" />);
    expect(id("codes-missing")!.textContent).toContain("0025_barfi_plus_and_discount_codes.sql");
  });
});

describe("Admin › Super Barfi grants Plus too", () => {
  it("adds a paid Plus grant and reports the learner's discount code", async () => {
    h.superList = [{ email: "p@x.af", plan: "plus", source: "admin", kind: "paid", amount_afn: 39, note: null, until: null, added_by: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), has_account: true }];
    h.addAnswer = { code: "NOWRUZ20", final: 39 };
    await render(<SuperPanel lang="en" locale="en-GB" reload={0} retryText="Retry" loadingText="…" />);
    expect(id("super-row-plan")!.textContent).toBe("Barfi Plus");
    const form = id("super-add")!;
    setValue(form.querySelector('input[type="email"]')!, "new@x.af");
    act(() => { (form.querySelector('input[name="super-plan"][value="plus"]') as HTMLInputElement).click(); });
    act(() => { (form.querySelector('input[name="super-kind"][value="paid"]') as HTMLInputElement).click(); });
    setValue(id("super-count")!, "1");
    await act(async () => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    expect(h.added[0]).toMatchObject({ email: "new@x.af", plan: "plus", kind: "paid" });
    expect(el.textContent).toContain(PLAN_TEXT.en.admin.codeApplied("NOWRUZ20", "۳۹"));
  });
});
