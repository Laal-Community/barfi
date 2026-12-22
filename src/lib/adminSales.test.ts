// Sales report helpers (lib/adminSales.ts): normalising the server's JSON, chart series, CSV and the empty state.
import { describe, expect, it } from "vitest";
import { normalizeSales, noSalesYet, salesCsv, salesSeries, statusCount } from "./adminSales";
import { problem } from "./admin";

const raw = {
  days: 14, since: "2026-12-08T00:00:00+00:00", at: "2026-12-21T10:00:00+00:00",
  all_time: { count: 5, paid: 3, revenue: "310.00", buyers: 2 },
  totals: { count: 4, paid: 2, revenue: 260, buyers: 1, average: "130.00" },
  by_status: [{ status: "paid", count: 2, amount: 250 }, { status: "pending", count: 1, amount: 200 }, { status: "review", count: 0, amount: 0 }, { status: "failed", count: 1, amount: 50 }],
  daily: Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 11, 8 + i));
    return { start: d.toISOString().slice(0, 10), revenue: i === 0 ? "50.00" : i === 13 ? 210 : 0, count: i === 0 || i === 13 ? 1 : 0 };
  }),
  weekly: [], monthly: [],
  top_products: [{ product: "plus30", count: 1, revenue: "210" }],
  recent: [{ id: "p1", email: "a@b.c", product: "plus30", status: "paid", amount_afn: "200.00", paid_amount: "210.00", transaction_id: "=HYPERLINK(1)", created_at: "2026-12-21T09:00:00Z", paid_at: null }],
};

describe("normalizeSales", () => {
  it("turns numeric strings into numbers", () => {
    const r = normalizeSales(raw);
    expect(r.all_time.revenue).toBe(310);
    expect(r.totals.average).toBe(130);
    expect(r.daily[0].revenue).toBe(50);
    expect(r.recent[0]).toMatchObject({ amount_afn: 200, paid_amount: 210, paid_at: null });
    expect(r.top_products[0].revenue).toBe(210);
  });
  it("survives an empty or odd answer", () => {
    const r = normalizeSales(null);
    expect(r.daily).toEqual([]);
    expect(r.all_time.count).toBe(0);
    expect(noSalesYet(r)).toBe(true);
    expect(noSalesYet(normalizeSales(raw))).toBe(false);
  });
});

describe("salesSeries", () => {
  const r = normalizeSales(raw);
  it("keeps every day", () => {
    expect(salesSeries(r, "day")).toHaveLength(14);
  });
  it("groups days into Saturday weeks (the Afghan week) and months, with the same total", () => {
    const w = salesSeries(r, "week");
    expect(w.map((x) => x.start)).toEqual(["2026-12-05", "2026-12-12", "2026-12-19"]);
    expect(w.reduce((a, x) => a + x.revenue, 0)).toBe(260);
    expect(w[0]).toMatchObject({ revenue: 50, count: 1 });
    expect(w.at(-1)).toMatchObject({ revenue: 210, count: 1 });
    const m = salesSeries(r, "month");
    expect(m).toEqual([{ start: "2026-12-01", revenue: 260, count: 2 }]);
  });
});

describe("statusCount and salesCsv", () => {
  const r = normalizeSales(raw);
  it("counts by status", () => {
    expect(statusCount(r, "pending")).toBe(1);
    expect(statusCount(r, "review")).toBe(0);
  });
  it("writes a CSV with a BOM, a header, and no formula injection", () => {
    const csv = salesCsv(r.recent);
    expect(csv.startsWith("\uFEFFcreated_at,paid_at,email,product,status,amount_afn,paid_amount,transaction_id,id\n")).toBe(true);
    expect(csv).toContain("2026-12-21T09:00:00Z,,a@b.c,plus30,paid,200,210,'=HYPERLINK(1),p1");
  });
});

describe("admin errors", () => {
  it("tells a missing function (migration not run) from other problems", () => {
    expect(problem({ code: "PGRST202", message: "Could not find the function public.admin_sales(p_days) in the schema cache" })).toBe("missing");
    expect(problem({ code: "42883", message: "function public.admin_errors(integer) does not exist" })).toBe("missing");
    expect(problem({ code: "42501", message: "not an admin" })).toBe("notadmin");
    expect(problem({ code: "XX000", message: "boom" })).toBe("error");
  });
});
