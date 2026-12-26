import { describe, expect, it } from "vitest";
import { addedPerMonth, endAfter, endOfKabulDay, parseCount, filterSuper, superCounts, type SuperRow } from "./adminSuper";

const NOW = Date.parse("2026-12-27T00:00:00Z");
const row = (p: Partial<SuperRow>): SuperRow => ({ email: "a@x.com", source: "admin", kind: "gift", amount_afn: null, note: null, until: null, added_by: "minanakwali@gmail.com", created_at: "2026-12-20T10:00:00Z", updated_at: "2026-12-20T10:00:00Z", has_account: true, ...p });
const rows = [
  row({ email: "gift-forever@x.com" }),
  row({ email: "gift-old@x.com", until: "2026-12-01T00:00:00Z", created_at: "2026-11-02T10:00:00Z" }),
  row({ email: "paid-live@x.com", kind: "paid", amount_afn: 50, until: "2027-01-20T00:00:00Z" }),
  row({ email: "app@x.com", kind: "paid", source: "app", until: "2026-12-10T00:00:00Z", created_at: "2026-11-15T00:00:00Z" }),
];

describe("admin Super analytics", () => {
  it("counts active/expired free and paid users", () => {
    expect(superCounts(rows, NOW)).toEqual({ activeGift: 1, activePaid: 1, expiredGift: 1, expiredPaid: 1 });
  });
  it("filters by kind, status and email", () => {
    expect(filterSuper(rows, { kind: "paid", status: "all", q: "" }, NOW).map((r) => r.email)).toEqual(["paid-live@x.com", "app@x.com"]);
    expect(filterSuper(rows, { kind: "all", status: "expired", q: "" }, NOW).map((r) => r.email)).toEqual(["gift-old@x.com", "app@x.com"]);
    expect(filterSuper(rows, { kind: "gift", status: "active", q: "FOREVER" }, NOW).map((r) => r.email)).toEqual(["gift-forever@x.com"]);
  });
  it("added per month (Kabul months), oldest first", () => {
    const m = addedPerMonth(rows, 3, NOW);
    expect(m).toEqual([{ start: "2026-10-01", gift: 0, paid: 0 }, { start: "2026-11-01", gift: 1, paid: 1 }, { start: "2026-12-01", gift: 1, paid: 1 }]);
  });
  it("an end date is the end of that Kabul day; empty = no end", () => {
    expect(endOfKabulDay("2027-01-31")).toBe("2027-01-31T19:29:59.000Z");
    expect(endOfKabulDay("")).toBeNull();
  });
  it("duration: now + n days/weeks/calendar months; whole numbers only, Dari digits too", () => {
    const now = Date.parse("2027-01-31T10:00:00Z");
    expect(endAfter(3, "days", now)).toBe("2027-02-03T10:00:00.000Z");
    expect(endAfter(2, "weeks", now)).toBe("2027-02-14T10:00:00.000Z");
    expect(endAfter(1, "months", now)).toBe("2027-02-28T10:00:00.000Z");
    expect(endAfter(12, "months", now)).toBe("2028-01-31T10:00:00.000Z");
    expect(endAfter(0, "days", now)).toBeNull();
    expect(parseCount("۳")).toBe(3);
    expect(parseCount("2.5")).toBeNaN();
    expect(parseCount("")).toBeNaN();
  });
});
