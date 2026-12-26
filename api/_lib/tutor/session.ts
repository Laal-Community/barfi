// The five-minute session clock as the server keeps it. start stamps the session (from the database's clock when the
// learner is signed in, otherwise this server's) and signs {sid, sub, lvl, lang, iat, exp} with HMAC-SHA256 into a
// token, so the app cannot move the start or the deadline. turn is refused after exp + TURN_GRACE_MS, review after
// exp + REVIEW_GRACE_MS. No database read is needed to check a turn.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { LEVELS, SESSION_MS, type Level, type UiLang } from "./contract.js";

type Env = Record<string, string | undefined>;

/** A reply already on its way when time runs out is still answered. */
export const TURN_GRACE_MS = 15_000;
/** The review can be written up to ten minutes after the deadline (slow networks, app reopened). */
export const REVIEW_GRACE_MS = 10 * 60_000;
export { SESSION_MS };

export interface SessionClaims { sid: string; sub: string; lvl: Level; lang: UiLang; iat: number; exp: number }

/** TUTOR_SESSION_SECRET, or (when unset) a key derived from the LLM key, which is only hashed and never sent. */
export function sessionSecret(env: Env): string | null {
  const own = (env.TUTOR_SESSION_SECRET ?? "").trim();
  if (own) return own;
  const base = ["GONKA_API_KEY", "GROQ_API_KEY", "CF_API_TOKEN", "GONKA2_API_KEY", "GEMINI_API_KEY"].map((k) => (env[k] ?? "").trim()).find(Boolean);
  return base ? createHash("sha256").update(`barfi-tutor-session:${base}`).digest("hex") : null;
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const fromB64url = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function signSession(c: SessionClaims, secret: string): string {
  const body = b64url(JSON.stringify(c));
  return `${body}.${b64url(createHmac("sha256", secret).update(body).digest())}`;
}

export function verifySession(token: unknown, secret: string): SessionClaims | null {
  if (typeof token !== "string" || token.length > 1000) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const want = createHmac("sha256", secret).update(body).digest();
  const got = fromB64url(sig);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const c = JSON.parse(fromB64url(body).toString("utf8")) as SessionClaims;
    if (typeof c.sid !== "string" || !UUID.test(c.sid) || typeof c.sub !== "string" || typeof c.iat !== "number" || typeof c.exp !== "number") return null;
    if (!LEVELS.includes(c.lvl) || (c.lang !== "fa" && c.lang !== "ps")) return null;
    // a call lasts its plan's length (2 minutes free, 5 Super), never more than SESSION_MS
    if (c.exp - c.iat <= 0 || c.exp - c.iat > SESSION_MS) return null;
    return c;
  } catch { return null; }
}

export type SessionCheck = { ok: true; claims: SessionClaims } | { ok: false; status: number; error: string };

/** The token is genuine, belongs to this caller (a signed-in learner's token only works for that learner) and is in time. */
export function checkSession(token: unknown, secret: string, user: string | null, now: number, graceMs: number): SessionCheck {
  const c = verifySession(token, secret);
  if (!c) return { ok: false, status: 401, error: "bad-session" };
  if (c.sub && c.sub !== (user ?? "")) return { ok: false, status: 401, error: "bad-session" };
  if (now < c.iat - 60_000) return { ok: false, status: 401, error: "bad-session" };
  if (now > c.exp + graceMs) return { ok: false, status: 410, error: "session-over" };
  return { ok: true, claims: c };
}

/**
 * One live session per learner (per IP for guests) in this function instance, for when the database is not available.
 * The database's unique index is the real guard for signed-in learners.
 */
export class ActiveSessions {
  private live = new Map<string, { sid: string; exp: number }>();
  /** The live session that blocks a new one, or null. */
  blocking(key: string, now: number): { sid: string; exp: number } | null {
    const s = this.live.get(key);
    if (!s || s.exp + TURN_GRACE_MS < now) { this.live.delete(key); return null; }
    return s;
  }
  open(key: string, sid: string, exp: number) {
    this.live.set(key, { sid, exp });
    if (this.live.size > 5000) { const now = Date.now(); for (const [k, v] of this.live) if (v.exp + TURN_GRACE_MS < now) this.live.delete(k); }
  }
  close(key: string, sid: string) { if (this.live.get(key)?.sid === sid) this.live.delete(key); }
  /** True when `sid` was replaced by a newer session (its token should no longer be answered). */
  replaced(key: string, sid: string, now: number): boolean { const s = this.blocking(key, now); return !!s && s.sid !== sid; }
}
