// Cloud save (lib/sync): only real changes are sent, and a save answers with what the server kept differently.
// Supabase is a small in-memory stand-in here; the store is the real one.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { create } from "zustand";

type Listener = (event: string, session: { user: { id: string; email: string } } | null) => void;
const db = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  saves: [] as { via: "rpc" | "upsert"; data: Record<string, unknown> }[],
  reads: 0,
  rpcMissing: false,
  /** Keys the "server" overrides on save (like the 0016 clock guard). */
  override: {} as Record<string, unknown>,
  listener: null as Listener | null,
}));

function store(data: Record<string, unknown>) {
  const { clock: _clock, ...rest } = data;
  db.row = { ...rest, ...db.override };
  return db.row;
}
const sb = {
  auth: { onAuthStateChange: (cb: Listener) => { db.listener = cb; return { data: { subscription: { unsubscribe() {} } } }; } },
  rpc: async (fn: string, args: Record<string, unknown>) => {
    if (fn === "save_progress") {
      if (db.rpcMissing) return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
      const sent = args.p_data as Record<string, unknown>;
      const stored = store(sent);
      db.saves.push({ via: "rpc", data: sent });
      const diff = Object.fromEntries(Object.entries(stored).filter(([k, v]) => JSON.stringify(sent[k]) !== JSON.stringify(v)));
      return { data: diff, error: null };
    }
    return { data: null, error: { code: "PGRST202", message: "Could not find the function" } }; // no 0016 clock here
  },
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => { db.reads++; return { data: db.row ? { data: db.row } : null, error: null }; } }) }),
    upsert: (row: { data: Record<string, unknown> }) => ({
      select: () => ({ maybeSingle: async () => { db.saves.push({ via: "upsert", data: row.data }); return { data: { data: store(row.data) }, error: null }; } }),
    }),
  }),
};

vi.mock("./supabase", () => ({
  getSupabase: async () => sb,
  useCloud: create(() => ({ user: null, status: "idle", recovery: false, checked: false })),
  authRedirect: () => "",
}));
vi.mock("./leaderboard", () => ({ pushGameData: async () => ({ ok: true }) }));
vi.mock("./social", () => ({ flushFeed: async () => {} }));
vi.mock("./pay", () => ({ refreshEntitlements: async () => {}, PAY_PRICES: {} }));

import { useStore } from "../store";
import { useCloud } from "./supabase";
import { resetSaveRpc } from "./progressSave";

const g = globalThis as { window?: EventTarget };
const hadWindow = "window" in g;
beforeAll(async () => {
  if (!hadWindow) g.window = new EventTarget();
  vi.useFakeTimers();
  useStore.getState().reset();
  const { startSync } = await import("./sync");
  await startSync();
});
afterAll(() => { vi.useRealTimers(); if (!hadWindow) delete g.window; });
beforeEach(() => { db.saves = []; db.override = {}; db.rpcMissing = false; resetSaveRpc(); });

/** Let the debounced save run and every await inside it settle. */
async function settle(ms = 3_100) { await vi.advanceTimersByTimeAsync(ms); for (let i = 0; i < 20; i++) await Promise.resolve(); }

describe("sync: saves only what changed", () => {
  it("signing in merges with the cloud and saves once; nothing more while nothing changes", async () => {
    db.listener!("SIGNED_IN", { user: { id: "u1", email: "a@example.com" } });
    await settle(10);
    expect(db.saves).toHaveLength(1); // a new account: the first copy goes up
    expect(db.saves[0].via).toBe("rpc");
    expect(useCloud.getState().status).toBe("saved");
    db.saves = [];
    // A change of reference that changes no value: no save goes out.
    useStore.setState({ streak: { ...useStore.getState().streak } });
    await settle();
    expect(db.saves).toHaveLength(0);
    expect(useCloud.getState().status).toBe("saved");
  });

  it("a real change is saved once, 3 s later, and the same value again is not saved", async () => {
    useStore.setState({ xp: useStore.getState().xp + 10 });
    await settle();
    expect(db.saves).toHaveLength(1);
    expect(db.saves[0].data.xp).toBe(useStore.getState().xp);
    expect((db.saves[0].data.clock as { tz: string }).tz).toBeTruthy();
    const xp = useStore.getState().xp;
    useStore.setState({ xp: xp + 1 });
    useStore.setState({ xp }); // back to what the cloud has
    await settle();
    expect(db.saves).toHaveLength(1);
  });

  it("what the server kept differently comes back alone and is taken onto the device, quietly; then nothing is resent", async () => {
    const xp = useStore.getState().xp;
    db.override = { xp: xp - 5 }; // the server keeps a lower XP (a changed clock tried to grant some)
    useStore.setState({ xp: xp + 20 });
    await settle();
    expect(db.saves).toHaveLength(1);
    expect(useStore.getState().xp).toBe(xp - 5);
    db.override = {};
    await settle();
    expect(db.saves).toHaveLength(1); // the corrected value is what the cloud already has
  });

  it("before migration 0018 the older upsert is used, and unchanged progress is still not resent", async () => {
    db.rpcMissing = true;
    useStore.setState({ xp: useStore.getState().xp + 3 });
    await settle();
    expect(db.saves.map((s) => s.via)).toEqual(["upsert"]);
    useStore.setState({ profile: useStore.getState().profile ? { ...useStore.getState().profile! } : null, xp: useStore.getState().xp });
    await settle();
    expect(db.saves).toHaveLength(1);
  });

  it("pull to refresh: when the cloud already has exactly this device's progress, nothing is written", async () => {
    const { syncNow } = await import("./sync");
    // The first merge may fill in defaults the stored copy lacks (a new field such as equipped.badge): saved once.
    await syncNow();
    await settle(10);
    expect(db.saves.length).toBeLessThanOrEqual(1);
    db.saves = [];
    const reads = db.reads;
    await syncNow();
    await settle(10);
    expect(db.reads).toBe(reads + 1);
    expect(db.saves).toHaveLength(0);
  });

  it("pull to refresh: when another device saved more, the merged copy is written back once", async () => {
    const { syncNow } = await import("./sync");
    db.row = { ...db.row!, xp: Number(db.row!.xp) + 500, history: { ...(db.row!.history as object) } };
    const want = Number(db.row.xp);
    await syncNow();
    await settle(10);
    expect(useStore.getState().xp).toBeGreaterThanOrEqual(want);
    // The merged copy differs from the cloud only if this device had something the cloud lacked; either way at most one save.
    expect(db.saves.length).toBeLessThanOrEqual(1);
    await settle();
    expect(db.saves.length).toBeLessThanOrEqual(1);
  });
});
