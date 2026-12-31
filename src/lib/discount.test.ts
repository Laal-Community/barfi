// The discount code on the Buy page (lib/discount.ts) and Admin › Discount codes' form rules (lib/adminDiscount.ts).
import { describe, expect, it } from "vitest";
import { normCode, readQuote, applyDiscount, whatsappWithText } from "./discount";
import { codeArgs, codeState, emptyCodeForm, formOf, normCodeRow, type CodeRow } from "./adminDiscount";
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
    expect(a).toEqual({ ok: true, args: { p_code: "NOWRUZ20", p_kind: "percent", p_value: 20, p_plans: ["super", "plus"], p_max_uses: 10, p_expires_at: "2027-03-21T19:29:59.000Z", p_active: true, p_note: null } });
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
