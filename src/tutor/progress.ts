// TutorProgressService: the learner's tutor results. Always kept on the device (localStorage, newest first, last 50);
// for a signed-in learner also saved to Supabase through public.tutor_finish (supabase/migrations/0019_tutor_sessions
// .sql), which only touches the caller's own session row (RLS) and decides the end time and status with the server's
// clock. A save that fails (offline, server down) stays queued and is retried by flush() (app start, back online).
// The transcript is sent only when the learner chose to keep it (SessionResult.transcript is null otherwise).
// No audio is ever stored anywhere.
import { cloudEnabled, getSupabase } from "../lib/supabase";
import type { Level, Review, SessionResult, TutorProgressService } from "./types";
import { keepableReview } from "./session";

/** Own key (session.ts keeps the screen's history under "barfi-tutor-history"); this one backs the cloud queue. */
export const HISTORY_KEY = "barfi-tutor-results";
export const PENDING_KEY = "barfi-tutor-pending";
export const MAX_LOCAL = 50;

type KV = Pick<Storage, "getItem" | "setItem" | "removeItem">;
interface RpcClient {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>;
  from(table: string): {
    select(cols: string): {
      eq(col: string, v: string): { maybeSingle(): PromiseLike<{ data: unknown; error: unknown }> };
      order(col: string, o: { ascending: boolean }): { limit(n: number): PromiseLike<{ data: unknown; error: unknown }> };
    };
    delete(): { eq(col: string, v: string): PromiseLike<{ error: unknown }> };
  };
  auth: { getSession(): Promise<{ data: { session: { user: { id: string } } | null } }> };
}

export interface ProgressDeps { storage: KV | null; client(): Promise<RpcClient | null> }

const read = <T>(s: KV | null, k: string, d: T): T => { try { const v = s?.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (s: KV | null, k: string, v: unknown) => { try { s?.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

interface Row { id: string; started_at: string; ended_at: string | null; status: string; level: Level; turns: number; summary: Review | null; transcript: SessionResult["transcript"] }

export function rowToResult(r: Row): SessionResult | null {
  if (!r.summary || r.status === "active") return null;
  return {
    sessionId: r.id, status: r.status as SessionResult["status"], level: r.level,
    startedAt: Date.parse(r.started_at), endedAt: r.ended_at ? Date.parse(r.ended_at) : Date.parse(r.started_at),
    turns: r.turns, review: r.summary, transcript: r.transcript ?? null, synced: true,
  };
}

export function createProgress(d: ProgressDeps): TutorProgressService & { flush(): Promise<number>; remove(sessionId: string): Promise<void>; local(): SessionResult[] } {
  const local = () => read<SessionResult[]>(d.storage, HISTORY_KEY, []);
  const pending = () => read<string[]>(d.storage, PENDING_KEY, []);
  const putLocal = (r: SessionResult) => {
    r = { ...r, transcript: null, review: keepableReview(r.review) }; // no conversation text on the device
    const list = [r, ...local().filter((x) => x.sessionId !== r.sessionId)].sort((a, b) => b.startedAt - a.startedAt).slice(0, MAX_LOCAL);
    write(d.storage, HISTORY_KEY, list);
  };
  const setPending = (ids: string[]) => write(d.storage, PENDING_KEY, [...new Set(ids)].slice(-MAX_LOCAL));

  async function signedIn(): Promise<RpcClient | null> {
    const c = await d.client().catch(() => null);
    if (!c) return null;
    const s = await c.auth.getSession().catch(() => null);
    return s?.data.session ? c : null;
  }

  /** "synced" | "local" (never will be: guest session or no row) | "retry" (try again later). */
  async function push(r: SessionResult): Promise<"synced" | "local" | "retry"> {
    const c = await signedIn();
    if (!c) return "retry";
    const { data, error } = await c.rpc("tutor_finish", {
      p_session: r.sessionId, p_status: r.status, p_review: keepableReview(r.review), p_turns: r.turns, p_transcript: null,
    });
    if (error) return error.code === "22023" ? "local" : "retry"; // bad data will never save; anything else may
    return data === "saved" || data === "duplicate" ? "synced" : "local";
  }

  async function sync(r: SessionResult): Promise<boolean> {
    const out = await push(r).catch(() => "retry" as const);
    if (out === "retry") { setPending([...pending(), r.sessionId]); return false; }
    setPending(pending().filter((id) => id !== r.sessionId));
    if (out === "synced") putLocal({ ...r, synced: true });
    return out === "synced";
  }

  return {
    async open({ sessionId }) {
      // the server opened the row at start (tutor_open); this confirms it is there for this learner
      const c = await signedIn();
      if (!c) return null;
      const { data } = await c.from("tutor_sessions").select("id").eq("id", sessionId).maybeSingle();
      return data && typeof (data as { id?: unknown }).id === "string" ? { id: (data as { id: string }).id } : null;
    },
    async save(r) {
      putLocal({ ...r, synced: false });
      return sync({ ...r, synced: false });
    },
    async flush() {
      const ids = pending();
      if (!ids.length) return 0;
      let done = 0;
      for (const r of local().filter((x) => ids.includes(x.sessionId) && !x.synced)) if (await sync(r)) done++;
      setPending(pending().filter((id) => local().some((x) => x.sessionId === id && !x.synced)));
      return done;
    },
    async history(limit = 20) {
      const mine = local();
      const c = await signedIn();
      if (!c) return mine.slice(0, limit);
      const { data, error } = await c.from("tutor_sessions").select("id, started_at, ended_at, status, level, turns, summary, transcript").order("started_at", { ascending: false }).limit(limit);
      if (error || !Array.isArray(data)) return mine.slice(0, limit);
      const remote = (data as Row[]).map(rowToResult).filter((x): x is SessionResult => !!x);
      const byId = new Map<string, SessionResult>();
      for (const r of [...remote, ...mine]) if (!byId.has(r.sessionId)) byId.set(r.sessionId, r);
      return [...byId.values()].sort((a, b) => b.startedAt - a.startedAt).slice(0, limit);
    },
    async remove(sessionId) {
      write(d.storage, HISTORY_KEY, local().filter((x) => x.sessionId !== sessionId));
      setPending(pending().filter((id) => id !== sessionId));
      const c = await signedIn();
      if (c) await c.from("tutor_sessions").delete().eq("id", sessionId);
    },
    local,
  };
}

export const tutorProgress = createProgress({
  storage: typeof localStorage !== "undefined" ? localStorage : null,
  client: async () => (cloudEnabled ? ((await getSupabase()) as unknown as RpcClient | null) : null),
});

// Saves that failed (offline, signed out at the time) are retried when the connection comes back and shortly after start.
if (typeof window !== "undefined" && cloudEnabled) {
  window.addEventListener("online", () => { void tutorProgress.flush().catch(() => 0); });
  setTimeout(() => { void tutorProgress.flush().catch(() => 0); }, 8000);
}
