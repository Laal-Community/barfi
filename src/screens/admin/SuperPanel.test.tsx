// @vitest-environment jsdom
// Admin › Super Barfi: analytics counts, the free/paid filter, the required Free (gift) / Paid choice when adding,
// and the "run migration 0020" message before the server has it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const h = vi.hoisted(() => ({ list: { ok: true, data: [] as unknown[] } as { ok: boolean; data?: unknown[]; error?: string }, added: [] as unknown[] }));
vi.mock("../../lib/adminSuper", async (orig) => ({
  ...(await orig<typeof import("../../lib/adminSuper")>()),
  adminSuperList: async () => h.list,
  adminSuperAdd: async (a: unknown) => { h.added.push(a); return { ok: true, data: null }; },
}));
import SuperPanel from "./SuperPanel";
import { SUPER_TEXT } from "../../i18n/superPlan";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLDivElement;
const row = (email: string, kind: "gift" | "paid", until: string | null, source = "admin") => ({ email, kind, source, until, amount_afn: kind === "paid" ? 50 : null, note: null, added_by: "minanakwali@gmail.com", created_at: new Date().toISOString(), updated_at: new Date().toISOString(), has_account: true });
beforeEach(() => { el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); h.added = []; (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} }; });
afterEach(() => { act(() => root.unmount()); el.remove(); });
const $ = (sel: string) => el.querySelector(sel) as HTMLElement | null;
const st = SUPER_TEXT.en.admin;
const render = () => act(async () => root.render(<SuperPanel lang="en" locale="en-GB" reload={0} retryText="Retry" loadingText="…" />));

describe("admin Super Barfi tab", () => {
  it("counts free vs paid, active vs expired, and filters the list by kind", async () => {
    h.list = { ok: true, data: [row("g@x.com", "gift", null), row("p@x.com", "paid", "2999-01-01T00:00:00Z"), row("old@x.com", "paid", "2020-01-01T00:00:00Z"), row("app@x.com", "paid", "2999-01-01T00:00:00Z", "app")] };
    await render();
    const n = (id: string) => $(`[data-testid="super-count-${id}"] strong`)!.textContent;
    expect([n("active-gift"), n("active-paid"), n("expired-gift"), n("expired-paid")]).toEqual(["۱", "۲", "۰", "۱"]) // fd() writes Dari digits;
    const giftBtn = [...el.querySelectorAll(".adm-super-filters button")].find((b) => b.textContent === st.gift) as HTMLButtonElement;
    await act(async () => giftBtn.click());
    expect([...el.querySelectorAll('[data-testid="super-list"] .adm-mail')].map((x) => x.textContent)).toEqual(["g@x.com"]);
  });
  it("adding needs Free (gift) or Paid; paid can carry an amount", async () => {
    h.list = { ok: true, data: [] };
    await render();
    const input = $('[data-testid="super-add"] input[type="email"]') as HTMLInputElement;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "new@x.com"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    const submit = $('[data-testid="super-add"] button.btn') as HTMLButtonElement;
    expect(submit.disabled).toBe(true); // no type chosen yet
    await act(async () => ($('input[value="paid"]') as HTMLInputElement).click());
    expect(submit.disabled).toBe(false);
    await act(async () => submit.click());
    expect(h.added).toEqual([{ email: "new@x.com", kind: "paid", until: null, amount: null, note: "" }]);
  });
  it("before migration 0020 it says which migration to run", async () => {
    h.list = { ok: false, error: "missing" };
    await render();
    expect($('[data-testid="super-missing"]')!.textContent).toContain("0020");
  });
});
