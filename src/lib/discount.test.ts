// The discount code on the Buy page (lib/discount.ts) and Admin › Discount codes' form rules (lib/adminDiscount.ts).
import { describe, expect, it } from "vitest";
import { normCode, readQuote, applyDiscount, whatsappWithText } from "./discount";
import { adminCodeSave, codeArgs, codeState, emptyCodeForm, formOf, grantOf, isFreeCode, normCodeRow, type CodeRow } from "./adminDiscount";
import { vi } from "vitest";

const adm = vi.hoisted(() => ({ calls: [] as [string, Record<string, unknown> | undefined][], answers: [] as unknown[] }));
vi.mock("./admin", async (orig) => ({
  ...(await orig<typeof import("./admin")>()),
  callAdmin: async (fn: string, args?: Record<string, unknown>) => { adm.calls.push([fn, args]); return adm.answers.shift() ?? { ok: true, data: null }; },
}));
import { PLAN_TEXT } from "../i18n/plans";

describe("the learner's code", () => {
  it("is read any way it is typed", () => {
    expect(normCode(" nowruz 20 ")).toBe("NOWRUZ20");
    expect(normCode("barfi۲۰")).toBe("BARFI20");
    expect(normCode("ab")).toBe("");
    expect(normCode("bad code!")).toBe("");
  });
  it("takes the server's price and never a broken one", () => {
    expect(readQuote({ ok: true, code: "X10", kind: "percent", value: 20, list: 99, discount: 20, final: 79 }, "super")).toMatchObject({ ok: true, final: 79 });
    expect(readQuote({ ok: true, code: "X10", list: 49, discount: 60, final: -11 }, "plus")).toEqual({ ok: false, reason: "not_found" });
    expect(readQuote({ ok: false, reason: "used_up" }, "plus")).toEqual({ ok: false, reason: "used_up" });
    expect(readQuote({ ok: false, reason: "weird" }, "plus")).toEqual({ ok: false, reason: "not_found" });
  });
  it("asks the server (discount_apply) as the learner; signed out, offline and before 0025 say so", async () => {
    const calls: unknown[] = [];
    const ok = await applyDiscount("nowruz20", "plus", async (fn, args) => { calls.push([fn, args]); return { data: { ok: true, code: "NOWRUZ20", list: 49, discount: 10, final: 39 }, error: null }; });
    expect(calls).toEqual([["discount_apply", { p_code: "NOWRUZ20", p_plan: "plus" }]]);
    expect(ok).toMatchObject({ ok: true, final: 39 });
    expect(await applyDiscount("NOWRUZ20", "plus", null)).toEqual({ ok: false, reason: "sign-in" });
    expect(await applyDiscount("NOWRUZ20", "plus", async () => { throw new Error("net"); })).toEqual({ ok: false, reason: "offline" });
    expect(await applyDiscount("NOWRUZ20", "plus", async () => ({ data: null, error: { code: "PGRST202" } }))).toEqual({ ok: false, reason: "missing" });
  });
  it("every reason has words in Dari, Pashto and English, and the WhatsApp message carries the code", () => {
    for (const l of ["fa", "ps", "en"] as const) for (const r of Object.values(PLAN_TEXT[l].code.reasons)) expect(r.length).toBeGreaterThan(3);
    const url = whatsappWithText("https://wa.me/93787356841", PLAN_TEXT.en.waMessage("Barfi Plus", "a@b.af", "NOWRUZ20", "39"));
    expect(decodeURIComponent(url.split("?text=")[1])).toContain("Discount code: NOWRUZ20");
  });
});

describe("admin code form", () => {
  const f = { ...emptyCodeForm(), code: "nowruz20", value: "20" };
  it("turns a form into the RPC's arguments (expiry = end of that Kabul day)", () => {
    const a = codeArgs({ ...f, maxUses: "۱۰", expires: "2027-03-21" });
    expect(a).toEqual({ ok: true, args: { p_code: "NOWRUZ20", p_kind: "percent", p_value: 20, p_plans: ["super", "plus"], p_max_uses: 10, p_expires_at: "2027-03-21T19:29:59.000Z", p_active: true, p_note: null, p_grant_unit: "days", p_grant_count: 30 } });
  });
  it("refuses a bad code, a bad value and no plan", () => {
    expect(codeArgs({ ...f, code: "x" })).toEqual({ ok: false, problem: "badCode" });
    expect(codeArgs({ ...f, value: "101" })).toEqual({ ok: false, problem: "badValue" });
    expect(codeArgs({ ...f, kind: "amount", value: "150" })).toMatchObject({ ok: true });
    expect(codeArgs({ ...f, value: "0" })).toEqual({ ok: false, problem: "badValue" });
    expect(codeArgs({ ...f, plans: [] })).toEqual({ ok: false, problem: "choosePlan" });
    expect(codeArgs({ ...f, maxUses: "0" })).toEqual({ ok: false, problem: "badValue" });
  });
  it("edits round-trip and states read right", () => {
    const row = normCodeRow({ code: "PLUS10", kind: "amount", value: "10" as unknown as number, plans: ["plus"], max_uses: null, expires_at: "2027-03-21T19:29:59.000Z", active: true, note: null,
      created_by: null, created_at: "", updated_at: "", uses: "2" as unknown as number, users: 2, applied: 1, discount_total: 20, revenue: 78, last_used: null } as CodeRow);
    expect(row.value).toBe(10); expect(row.uses).toBe(2);
    expect(formOf(row)).toMatchObject({ code: "PLUS10", kind: "amount", value: "10", plans: ["plus"], expires: "2027-03-21" });
    expect(codeState(row, Date.parse("2027-01-01"))).toBe("on");
    expect(codeState(row, Date.parse("2027-04-01"))).toBe("expired");
    expect(codeState({ ...row, active: false })).toBe("off");
  });
});

describe("how long a code's plan lasts (0026)", () => {
  const f = { ...emptyCodeForm(), code: "plus30free", value: "100", plans: ["plus" as const] };
  it("a new code gives 30 days unless changed; days, months, no end and the usual length", () => {
    expect(emptyCodeForm()).toMatchObject({ lengthUnit: "days", lengthCount: "30" });
    const args = (g: Partial<typeof f>) => { const a = codeArgs({ ...f, ...g }); return a.ok ? [a.args.p_grant_unit, a.args.p_grant_count] : a.problem; };
    expect(args({})).toEqual(["days", 30]);
    expect(args({ lengthUnit: "days", lengthCount: "۴۵" })).toEqual(["days", 45]);
    expect(args({ lengthUnit: "months", lengthCount: "3" })).toEqual(["months", 3]);
    expect(args({ lengthUnit: "forever", lengthCount: "12" })).toEqual(["forever", null]);
    expect(args({ lengthUnit: "days", lengthCount: "" })).toEqual([null, null]); // the plan's usual length
    expect(args({ lengthUnit: "months", lengthCount: " " })).toEqual([null, null]);
  });
  it("refuses a length the server would refuse", () => {
    for (const [u, c] of [["days", "0"], ["days", "3651"], ["months", "121"], ["days", "1.5"], ["months", "-2"], ["days", "abc"]] as const)
      expect(codeArgs({ ...f, lengthUnit: u, lengthCount: c })).toEqual({ ok: false, problem: "badLength" });
    expect(codeArgs({ ...f, lengthUnit: "days", lengthCount: "3650" })).toMatchObject({ ok: true });
    expect(codeArgs({ ...f, lengthUnit: "months", lengthCount: "120" })).toMatchObject({ ok: true });
  });
  it("reads the server's length safely and edits round-trip", () => {
    expect(grantOf("days", "30")).toEqual({ grant_unit: "days", grant_count: 30 });
    expect(grantOf("forever", 5)).toEqual({ grant_unit: "forever", grant_count: null });
    expect(grantOf("weeks", 2)).toEqual({ grant_unit: null, grant_count: null });
    expect(grantOf(undefined, undefined)).toEqual({ grant_unit: null, grant_count: null }); // a server without 0026
    const base = { code: "X10", kind: "percent", value: 100, plans: ["plus"], max_uses: null, expires_at: null, active: true, note: null, created_by: null, created_at: "", updated_at: "", uses: 0, users: 0, applied: 0, discount_total: 0, revenue: 0, last_used: null } as CodeRow;
    expect(formOf(normCodeRow({ ...base, grant_unit: "months", grant_count: 2 }))).toMatchObject({ lengthUnit: "months", lengthCount: "2" });
    expect(formOf(normCodeRow({ ...base, grant_unit: "forever", grant_count: null }))).toMatchObject({ lengthUnit: "forever", lengthCount: "" });
    const legacy = formOf(normCodeRow(base));
    expect(legacy).toMatchObject({ lengthUnit: "days", lengthCount: "" }); // editing an older code keeps the usual length
    expect(codeArgs(legacy)).toMatchObject({ ok: true, args: { p_grant_unit: null, p_grant_count: null } });
  });
  it("knows a free code (100% or an amount at least every plan's price)", () => {
    const P = { super: 99, plus: 49 };
    expect(isFreeCode({ kind: "percent", value: 100, plans: ["plus"] }, P)).toBe(true);
    expect(isFreeCode({ kind: "percent", value: 99, plans: ["plus"] }, P)).toBe(false);
    expect(isFreeCode({ kind: "amount", value: 49, plans: ["plus"] }, P)).toBe(true);
    expect(isFreeCode({ kind: "amount", value: 49, plans: ["plus", "super"] }, P)).toBe(false);
  });
  it("the server's answer: the length, and a free code switched on at once", () => {
    expect(readQuote({ ok: true, code: "P30", kind: "percent", value: 100, list: 49, discount: 49, final: 0, grant_unit: "days", grant_count: 30, granted: true, until: 1_800_000_000_000 }, "plus"))
      .toMatchObject({ ok: true, final: 0, grant: { unit: "days", count: 30 }, granted: { until: 1_800_000_000_000 } });
    expect(readQuote({ ok: true, code: "S3", kind: "percent", value: 20, list: 99, discount: 20, final: 79, grant_unit: "months", grant_count: 3, granted: true, until: 5 }, "super"))
      .toMatchObject({ grant: { unit: "months", count: 3 }, granted: null }); // a price above 0 is never "granted"
    expect(readQuote({ ok: true, code: "OLD", list: 49, discount: 49, final: 0 }, "plus")).toMatchObject({ grant: null, granted: null });
    expect(readQuote({ ok: true, code: "F", list: 99, discount: 99, final: 0, grant_unit: "forever", granted: true, until: 253402300799000 }, "super"))
      .toMatchObject({ grant: { unit: "forever", count: null }, granted: { until: 253402300799000 } });
  });
  it("saving on a server without 0026: the usual length still saves (0025 arguments), a set length asks for 0026", async () => {
    adm.calls = []; adm.answers = [{ ok: false, error: "missing" }, { ok: true, data: null }];
    const a = codeArgs({ ...f, lengthCount: "" }); if (!a.ok) throw new Error("form");
    expect(await adminCodeSave(a.args)).toEqual({ ok: true, data: null });
    expect(adm.calls.map((c) => Object.keys(c[1] ?? {}).includes("p_grant_unit"))).toEqual([true, false]);
    adm.calls = []; adm.answers = [{ ok: false, error: "missing" }];
    const b = codeArgs(f); if (!b.ok) throw new Error("form");
    expect(await adminCodeSave(b.args)).toEqual({ ok: false, error: "missing" });
    expect(adm.calls).toHaveLength(1);
  });
  it("every new string exists in Dari, Pashto and English", () => {
    for (const l of ["fa", "ps", "en"] as const) {
      const x = PLAN_TEXT[l].admin.codes, c = PLAN_TEXT[l].code;
      for (const t of [x.length, x.lengthHint, x.days, x.months, x.forever, x.count, x.badLength, x.lengthUsual, x.copy, x.copied, x.nDays("30", 30), x.nMonths("3", 3), x.freeFor("x"), c.granted("P", "D"), c.grantedForever("P"), c.forLength("x")])
        expect(t.trim().length).toBeGreaterThan(1);
      expect(x.lengthMissing).toContain("0026_discount_code_durations.sql");
    }
    expect(PLAN_TEXT.fa.admin.codes.freeFor(PLAN_TEXT.fa.admin.codes.nDays("۳۰", 30))).toBe("۳۰ روز رایگان");
    expect(PLAN_TEXT.en.admin.codes.nDays("1", 1)).toBe("1 day");
  });
});
