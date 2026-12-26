// admin_sales where public.purchases is missing (0003 never run): an empty report, not an error (lib/adminSales.ts).
import { describe, expect, it, vi } from "vitest";

let answer: { data: unknown; error: { code?: string; message?: string } | null } = { data: null, error: null };
vi.mock("./supabase", () => ({
  getSupabase: async () => ({ rpc: async () => answer }),
  useCloud: { getState: () => ({ user: { id: "u1" } }) },
}));
const { adminSales, noSalesYet } = await import("./adminSales");

describe("adminSales guard", () => {
  it("shows no sales when the purchases table is missing", async () => {
    answer = { data: null, error: { code: "42P01", message: 'relation "public.purchases" does not exist' } };
    const r = await adminSales(30);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(noSalesYet(r.data)).toBe(true); expect(r.data.days).toBe(30); expect(r.data.recent).toEqual([]); }
  });
  it("still reports a missing function and other errors", async () => {
    answer = { data: null, error: { code: "PGRST202", message: "Could not find the function public.admin_sales" } };
    expect(await adminSales(30)).toEqual({ ok: false, error: "missing" });
    answer = { data: null, error: { code: "42501", message: "not an admin" } };
    expect(await adminSales(30)).toEqual({ ok: false, error: "notadmin" });
  });
});
