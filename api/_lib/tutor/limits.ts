// Rate limits and CORS for api/tutor.ts. Memory is per function instance, so these are speed bumps against abuse
// (and against spending the LLM budget), not a guarantee; the session token and database are the real rules.

/** Sliding-window limiter: `max` hits per `windowMs` per key. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(readonly max: number, readonly windowMs: number) {}
  /** True when `key` is over its limit (the hit is not counted then). */
  limited(key: string, now = Date.now()): boolean {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.max) { this.hits.set(key, list); return true; }
    list.push(now); this.hits.set(key, list);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (!v.some((t) => now - t < this.windowMs)) this.hits.delete(k);
    return false;
  }
  /** Seconds until `key` may try again (0 when it may now). */
  retryAfter(key: string, now = Date.now()): number {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    return list.length < this.max ? 0 : Math.ceil((list[0] + this.windowMs - now) / 1000);
  }
}

const MIN = 60_000, HOUR = 60 * MIN;

/** The tutor's limits. Signed-in learners are limited per learner AND per IP; guests per IP (and much tighter). */
export function tutorLimits() {
  return {
    ip: new RateLimiter(240, 10 * MIN),           // every POST from one IP (a school's shared IP stays well inside)
    startUser: new RateLimiter(6, HOUR), startUserDay: new RateLimiter(15, 24 * HOUR),
    startGuest: new RateLimiter(2, HOUR), startGuestDay: new RateLimiter(4, 24 * HOUR),
    turn: new RateLimiter(40, 10 * MIN),          // a lively 5-minute session is ~15–25 turns
    perSession: new RateLimiter(45, 20 * MIN),
    review: new RateLimiter(8, HOUR),
    tts: new RateLimiter(200, 10 * MIN),          // a reply is voiced in up to two parts (first sentence, then the rest) + its explanation
    live: new RateLimiter(6, 10 * MIN),           // Gemini Live tokens (one per call, plus a reconnect or two)
    intro: new RateLimiter(6, 10 * MIN),          // opening line when a Live call falls back before Barfi spoke
    chat: new RateLimiter(30, 10 * MIN),          // Text Barfi questions per IP (no session, no time limit; protects the free AI quota)
  };
}
export type TutorLimits = ReturnType<typeof tutorLimits>;

type Env = Record<string, string | undefined>;

/** Origins allowed to call the tutor from a browser: the site, its previews, the Android app (https://localhost), local dev. */
export function allowedOrigin(origin: string | undefined, env: Env): string | null {
  if (!origin) return null;
  const extra = (env.TUTOR_ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const ok = ["https://localhost", "http://localhost", "capacitor://localhost", "https://barfiaf.vercel.app", ...extra];
  if (ok.includes(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return origin;
  if (/^https:\/\/barfi[a-z0-9-]*\.vercel\.app$/.test(origin)) return origin;
  return null;
}

/** The caller's IP (Vercel puts the client first in x-forwarded-for). */
export function clientIp(headers: Record<string, string | string[] | undefined>, remote?: string): string {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "");
  const ip = one(headers["x-real-ip"]).trim() || one(headers["x-forwarded-for"]).split(",")[0].trim() || remote || "unknown";
  return ip.slice(0, 64);
}
