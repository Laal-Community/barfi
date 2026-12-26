import { beforeEach, describe, expect, it } from "vitest";
import { freshProgress, type SyncedProgress } from "../store";
import { backFromDiff, missingFunction, progressSig, resetSaveRpc, RPC_MISSING_RETRY, saveProgress, type DbError, type SaveClient } from "./progressSave";
import { serverCorrections } from "./serverTime";

type Call = { kind: "rpc" | "upsert"; args: Record<string, unknown> };
/** A stand-in for the Supabase client: answers for save_progress and for the older upsert. */
function fakeClient(rpc: { data?: unknown; error?: DbError | null }, upsert: { data?: unknown; error?: DbError | null } = {}) {
  const calls: Call[] = [];
  const sb: SaveClient = {
    rpc: async (fn, args) => { calls.push({ kind: "rpc", args: { fn, ...args } }); return { data: rpc.data ?? null, error: rpc.error ?? null }; },
    from: () => ({
      upsert: (row) => ({
        select: () => ({
          maybeSingle: async () => { calls.push({ kind: "upsert", args: row }); return { data: upsert.error ? null : { data: upsert.data }, error: upsert.error ?? null }; },
        }),
      }),
    }),
  };
  return { sb, calls };
}
const progress = (over: Partial<SyncedProgress> = {}): SyncedProgress => ({ ...freshProgress(), xp: 120, streak: { count: 4, last: "2026-12-25" }, ...over });

beforeEach(() => resetSaveRpc());

describe("progressSig", () => {
  it("is the same for the same progress whatever the key order, and ignores keys that are not synced", () => {
    const a = progress();
    const b = Object.fromEntries(Object.entries(a).reverse());
    expect(progressSig(b, "Asia/Kabul")).toBe(progressSig(a, "Asia/Kabul"));
    expect(progressSig({ ...a, clock: { tz: "x" }, legacyField: 1 }, "Asia/Kabul")).toBe(progressSig(a, "Asia/Kabul"));
  });

  it("changes with any synced value or the time zone", () => {
    const a = progress();
    expect(progressSig(progress({ xp: 121 }), "Asia/Kabul")).not.toBe(progressSig(a, "Asia/Kabul"));
    expect(progressSig(progress({ streak: { count: 4, last: "2026-12-24" } }), "Asia/Kabul")).not.toBe(progressSig(a, "Asia/Kabul"));
    expect(progressSig(a, "Europe/Berlin")).not.toBe(progressSig(a, "Asia/Kabul"));
  });
});

describe("saveProgress through save_progress (0018)", () => {
  it("sends the progress with its time zone and gets back only the differences; an honest save is {}", async () => {
    const { sb, calls } = fakeClient({ data: {} });
    const sent = progress();
    const r = await saveProgress(sb, "u1", sent, "Asia/Kabul", "2026-12-25T05:00:00.000Z");
    expect(calls).toEqual([{ kind: "rpc", args: { fn: "save_progress", p_data: { ...sent, clock: { tz: "Asia/Kabul" } }, p_updated_at: "2026-12-25T05:00:00.000Z" } }]);
    expect(r).toMatchObject({ ok: true, via: "rpc" });
    if (!r.ok) throw new Error();
    expect(r.back).toEqual({ ...sent });
    expect(serverCorrections(sent, r.back, sent)).toBeNull();
  });

  it("a changed key comes back alone and gives the same corrections as the full copy did", async () => {
    const sent = progress({ streak: { count: 9, last: "2026-12-26" } });
    const kept = { count: 4, last: "2026-12-25" };
    const { sb } = fakeClient({ data: { streak: kept } });
    const r = await saveProgress(sb, "u1", sent, "Asia/Kabul", "t");
    if (!r.ok) throw new Error();
    const full = { ...sent, streak: kept }; // what the old upsert ... select("data") answered
    expect(serverCorrections(sent, r.back, sent)).toEqual(serverCorrections(sent, full, sent));
    expect(serverCorrections(sent, r.back, sent)).toEqual({ streak: kept });
    // And the signature of what is stored is the one of the corrected device state.
    expect(progressSig(r.back, "Asia/Kabul")).toBe(progressSig({ ...sent, streak: kept }, "Asia/Kabul"));
  });

  it("an error that is not a missing function is reported (no second write)", async () => {
    const { sb, calls } = fakeClient({ error: { code: "42501", message: "permission denied" } });
    const r = await saveProgress(sb, "u1", progress(), "Asia/Kabul", "t");
    expect(r).toMatchObject({ ok: false, via: "rpc" });
    expect(calls.map((c) => c.kind)).toEqual(["rpc"]);
  });
});

describe("saveProgress before 0018 is run", () => {
  it("falls back to the older upsert (full copy back) and does not ask for the function again for a while", async () => {
    const sent = progress();
    const { sb, calls } = fakeClient({ error: { code: "PGRST202", message: "Could not find the function public.save_progress" } }, { data: { ...sent } });
    const r1 = await saveProgress(sb, "u1", sent, "Asia/Kabul", "t", 1_000);
    expect(r1).toMatchObject({ ok: true, via: "upsert", back: { ...sent } });
    expect(calls.map((c) => c.kind)).toEqual(["rpc", "upsert"]);
    expect(calls[1].args).toEqual({ user_id: "u1", data: { ...sent, clock: { tz: "Asia/Kabul" } }, updated_at: "t" });
    await saveProgress(sb, "u1", sent, "Asia/Kabul", "t", 1_000 + RPC_MISSING_RETRY - 1);
    expect(calls.map((c) => c.kind)).toEqual(["rpc", "upsert", "upsert"]);
    await saveProgress(sb, "u1", sent, "Asia/Kabul", "t", 1_000 + RPC_MISSING_RETRY);
    expect(calls.map((c) => c.kind)).toEqual(["rpc", "upsert", "upsert", "rpc", "upsert"]);
  });

  it("a failed upsert is an error; an empty answer means no corrections", async () => {
    const missing = { code: "42883", message: "function public.save_progress(jsonb, timestamptz) does not exist" };
    expect((await saveProgress(fakeClient({ error: missing }, { error: { message: "offline" } }).sb, "u1", progress(), "z", "t")).ok).toBe(false);
    resetSaveRpc();
    expect(await saveProgress(fakeClient({ error: missing }, { data: null }).sb, "u1", progress(), "z", "t")).toMatchObject({ ok: true, back: null });
  });

  it("missingFunction knows PostgREST's and Postgres's answers", () => {
    expect(missingFunction({ code: "PGRST202" })).toBe(true);
    expect(missingFunction({ code: "42883" })).toBe(true);
    expect(missingFunction({ message: "Could not find the function public.save_progress(p_data, p_updated_at) in the schema cache" })).toBe(true);
    expect(missingFunction({ code: "42501", message: "permission denied" })).toBe(false);
    expect(missingFunction(null)).toBe(false);
  });
});

describe("backFromDiff", () => {
  it("is the sent copy with the server's keys on top; anything that is not an object adds nothing", () => {
    const sent = progress();
    expect(backFromDiff(sent, { xp: 100 })).toEqual({ ...sent, xp: 100 });
    expect(backFromDiff(sent, null)).toEqual({ ...sent });
    expect(backFromDiff(sent, [1, 2])).toEqual({ ...sent });
    expect(backFromDiff(sent, { clock: { tz: "x" } })).toEqual({ ...sent });
  });
});
