// Tutor results: always on the device, saved to Supabase (tutor_finish) when signed in, queued and retried when not.
import { describe, expect, it, vi } from "vitest";
import { HISTORY_KEY, PENDING_KEY, createProgress, rowToResult } from "./progress";
import type { SessionResult } from "./types";

function mem() { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }; }
const review = { summary: "s", wentWell: [], corrections: [], vocab: [], pronunciation: [], nextPractice: "", score: 60, suggestedLevel: "beginner" as const };
const result = (id: string, startedAt = 1000, transcript: SessionResult["transcript"] = null): SessionResult => ({ sessionId: id, status: "completed", level: "beginner", startedAt, endedAt: startedAt + 300_000, turns: 4, review, transcript, synced: false });

function client(rpc: (fn: string, args: Record<string, unknown>) => { data: unknown; error: { code?: string } | null }, signedIn = true, rows: unknown[] = []) {
  const del = vi.fn(async () => ({ error: null }));
  return {
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => rpc(fn, args)),
    from: vi.fn(() => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: rows[0] ?? null, error: null }) }), order: () => ({ limit: async () => ({ data: rows, error: null }) }) }),
      delete: () => ({ eq: del }),
    })),
    auth: { getSession: async () => ({ data: { session: signedIn ? { user: { id: "u" } } : null } }) },
    del,
  };
}

describe("TutorProgressService", () => {
  it("saves locally and to Supabase, without the transcript unless kept", async () => {
    const s = mem(); const c = client(() => ({ data: "saved", error: null }));
    const p = createProgress({ storage: s, client: async () => c });
    expect(await p.save(result("a"))).toBe(true);
    expect(c.rpc).toHaveBeenCalledWith("tutor_finish", expect.objectContaining({ p_session: "a", p_status: "completed", p_transcript: null, p_turns: 4 }));
    expect(p.local()[0]).toMatchObject({ sessionId: "a", synced: true });
    await p.save(result("b", 2000, [{ role: "learner", text: "hi" }]));
    expect(c.rpc.mock.calls[1][1].p_transcript).toEqual([{ role: "learner", text: "hi" }]);
    expect(p.local().map((r) => r.sessionId)).toEqual(["b", "a"]);
  });
  it("queues a failed save and flushes it later", async () => {
    const s = mem(); let up = false;
    const c = client(() => (up ? { data: "saved", error: null } : { data: null, error: { code: "PGRST000" } }));
    const p = createProgress({ storage: s, client: async () => c });
    expect(await p.save(result("a"))).toBe(false);
    expect(JSON.parse(s.m.get(PENDING_KEY)!)).toEqual(["a"]);
    up = true;
    expect(await p.flush()).toBe(1);
    expect(JSON.parse(s.m.get(PENDING_KEY)!)).toEqual([]);
    expect(p.local()[0].synced).toBe(true);
  });
  it("a guest's result stays on the device and is retried after sign-in", async () => {
    const s = mem();
    const p = createProgress({ storage: s, client: async () => client(() => ({ data: "saved", error: null }), false) });
    expect(await p.save(result("g"))).toBe(false);
    expect(JSON.parse(s.m.get(HISTORY_KEY)!)[0].sessionId).toBe("g");
    expect(JSON.parse(s.m.get(PENDING_KEY)!)).toEqual(["g"]);
  });
  it("not_found (no server row) is kept locally and not retried", async () => {
    const s = mem();
    const p = createProgress({ storage: s, client: async () => client(() => ({ data: "not_found", error: null })) });
    expect(await p.save(result("x"))).toBe(false);
    expect(JSON.parse(s.m.get(PENDING_KEY)!)).toEqual([]);
  });
  it("history merges Supabase rows and local results, newest first", async () => {
    const row = { id: "r", started_at: new Date(5000).toISOString(), ended_at: new Date(9000).toISOString(), status: "ended_early", level: "beginner", turns: 2, summary: review, transcript: null };
    const s = mem();
    const p = createProgress({ storage: s, client: async () => client(() => ({ data: "saved", error: null }), true, [row]) });
    await p.save(result("a", 1000));
    expect((await p.history()).map((r) => r.sessionId)).toEqual(["r", "a"]);
    expect(rowToResult({ ...row, status: "active" } as never)).toBeNull();
  });
  it("remove deletes locally and in the cloud", async () => {
    const s = mem(); const c = client(() => ({ data: "saved", error: null }));
    const p = createProgress({ storage: s, client: async () => c });
    await p.save(result("a"));
    await p.remove("a");
    expect(p.local()).toEqual([]);
    expect(c.del).toHaveBeenCalledWith("id", "a");
  });
});
