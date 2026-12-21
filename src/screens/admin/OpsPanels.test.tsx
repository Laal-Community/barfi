// @vitest-environment jsdom
// The admin page's Sales and Errors tabs: the "run migration" message, the empty states and the lists.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { OPS_TEXT } from "../../i18n/ops";

const rpc = vi.hoisted(() => ({ result: null as unknown }));
vi.mock("../../lib/admin", async (orig) => ({ ...(await orig<typeof import("../../lib/admin")>()), callAdmin: vi.fn(async () => rpc.result) }));
import SalesPanel from "./SalesPanel";
import ErrorsPanel from "./ErrorsPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null, host: HTMLDivElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); });
async function mount(el: React.ReactElement) {
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  await act(async () => { root!.render(el); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return host;
}
const common = { locale: "fa-AF", failedText: "failed", retryText: "retry", loadingText: "loading", reload: 0 };
const fa = OPS_TEXT.fa;

const emptyReport = {
  days: 30, since: "", at: "", all_time: { count: 0, paid: 0, revenue: 0, buyers: 0 }, totals: { count: 0, paid: 0, revenue: 0, buyers: 0, average: 0 },
  by_status: [], daily: [], weekly: [], monthly: [], top_products: [], recent: [],
};

describe("Sales tab", () => {
  it("says to run migration 0013 when the server has no admin_sales", async () => {
    rpc.result = { ok: false, error: "missing" };
    const h = await mount(<SalesPanel s={fa.sales} {...common} />);
    expect(h.textContent).toContain("0013_admin_sales.sql");
  });
  it("shows a friendly empty state with no purchases", async () => {
    rpc.result = { ok: true, data: emptyReport };
    const h = await mount(<SalesPanel s={fa.sales} {...common} />);
    expect(h.querySelector(".admin-sales-empty")?.textContent).toContain(fa.sales.emptyTitle);
    expect(h.querySelector("svg")).toBeNull();
  });
  it("shows cards, charts and the latest purchases", async () => {
    rpc.result = { ok: true, data: { ...emptyReport,
      all_time: { count: 2, paid: 1, revenue: 50, buyers: 1 }, totals: { count: 2, paid: 1, revenue: 50, buyers: 1, average: 50 },
      by_status: [{ status: "paid", count: 1, amount: 50 }, { status: "pending", count: 1, amount: 200 }],
      daily: [{ start: "2026-12-20", revenue: 0, count: 0 }, { start: "2026-12-21", revenue: 50, count: 1 }],
      top_products: [{ product: "gems100", count: 1, revenue: 50 }],
      recent: [
        { id: "a", email: "x@y.z", product: "gems100", status: "paid", amount_afn: 50, paid_amount: 50, transaction_id: "t", created_at: "2026-12-21T08:00:00Z", paid_at: "2026-12-21T08:01:00Z" },
        { id: "b", email: "x@y.z", product: "plus30", status: "pending", amount_afn: 200, paid_amount: null, transaction_id: null, created_at: "2026-12-21T07:00:00Z", paid_at: null },
      ] } };
    const h = await mount(<SalesPanel s={fa.sales} {...common} />);
    expect(h.querySelector(".adm-stat strong")?.textContent).toBe("۵۰ افغانی");
    expect(h.querySelectorAll("svg").length).toBe(2);
    expect(h.textContent).toContain("۱۰۰ الماس");
    expect(h.querySelectorAll(".adm-purchase, .admin-sales-table tbody tr").length).toBe(2);
  });
});

describe("Errors tab", () => {
  it("says to run migration 0014 when the server has no admin_errors", async () => {
    rpc.result = { ok: false, error: "missing" };
    const h = await mount(<ErrorsPanel e={fa.errors} {...common} />);
    expect(h.textContent).toContain("0014_client_errors.sql");
  });
  it("lists grouped errors with count, page and version", async () => {
    rpc.result = { ok: true, data: [{ fingerprint: "f", message: "TypeError: x is undefined", route: "/?view=profile", app_version: "0.18.0", platform: "web",
      source: "onerror", stack: "at f", count: "12", days: 2, users: 3, first_seen: "2026-12-20T00:00:00Z", last_seen: "2026-12-21T00:00:00Z" }] };
    const h = await mount(<ErrorsPanel e={fa.errors} {...common} />);
    expect(h.querySelector(".adm-count")?.textContent).toBe("۱۲ بار");
    expect(h.textContent).toContain("/?view=profile");
    expect(h.textContent).toContain("0.18.0");
    expect(h.querySelector(".adm-stack pre")?.textContent).toBe("at f");
  });
  it("is happy when there are none", async () => {
    rpc.result = { ok: true, data: [] };
    const h = await mount(<ErrorsPanel e={fa.errors} {...common} />);
    expect(h.textContent).toContain(fa.errors.empty);
  });
});
