// Who is calling: a Supabase access token (Authorization: Bearer …) verified on the server.
//   * With SUPABASE_JWT_SECRET (the project's legacy HS256 JWT secret) the token is checked locally (signature, exp,
//     aud "authenticated", role) with no network call.
//   * Otherwise Supabase itself is asked (GET /auth/v1/user), and the answer is cached for a few minutes (never past the
//     token's own expiry) so each turn of a session does not ask again.
// No token = a guest (tighter limits). A token that is present but invalid is refused, so the app refreshes it.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export const DEFAULT_SUPABASE_URL = "https://nrtferunhimpklnshqtk.supabase.co";
/** Barfi's publishable (anon) key: public by design (it ships in the app); only used to ask who a token belongs to. */
export const DEFAULT_SUPABASE_ANON = "sb_publishable_NxP3PFzkU3rDscgK2og90Q_lsBfdOXa";

export type Caller = { kind: "user"; id: string } | { kind: "guest" } | { kind: "invalid" } | { kind: "unavailable" };

export function bearer(h: string | string[] | undefined): string {
  const v = Array.isArray(h) ? h[0] : h ?? "";
  const m = /^Bearer\s+(\S+)$/i.exec(v.trim());
  return m ? m[1] : "";
}

const fromB64url = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The token's claims when it is a genuine, unexpired HS256 Supabase user token signed with `secret`; null otherwise. */
export function verifyHs256(token: string, secret: string, now = Date.now()): { sub: string; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(fromB64url(parts[0]).toString("utf8")) as { alg?: string };
    if (header.alg !== "HS256") return null;
    const want = createHmac("sha256", secret).update(`${parts[0]}.${parts[1]}`).digest();
    const got = fromB64url(parts[2]);
    if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
    const c = JSON.parse(fromB64url(parts[1]).toString("utf8")) as { sub?: string; exp?: number; aud?: string | string[]; role?: string };
    const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
    if (!c.sub || !UUID.test(c.sub) || typeof c.exp !== "number" || c.exp * 1000 <= now) return null;
    if (!aud.includes("authenticated") || c.role !== "authenticated") return null;
    return { sub: c.sub, exp: c.exp * 1000 };
  } catch { return null; }
}

/** The exp claim of a JWT without checking it (only to bound the cache). */
function expOf(token: string): number | null {
  try { const c = JSON.parse(fromB64url(token.split(".")[1] ?? "").toString("utf8")) as { exp?: number }; return typeof c.exp === "number" ? c.exp * 1000 : null; }
  catch { return null; }
}

export class AuthVerifier {
  private cache = new Map<string, { id: string | null; until: number }>();
  constructor(private env: Env = process.env, private f?: Fetch, private ttlMs = 5 * 60_000) {}

  async caller(authorization: string | string[] | undefined, now = Date.now()): Promise<Caller> {
    const token = bearer(authorization);
    if (!token) return { kind: "guest" };
    if (token.length > 4096) return { kind: "invalid" };
    const secret = (this.env.SUPABASE_JWT_SECRET ?? "").trim();
    if (secret) {
      const c = verifyHs256(token, secret, now);
      if (c) return { kind: "user", id: c.sub };
      // a token signed with the project's newer asymmetric keys: fall through to asking Supabase
      if (!/"alg"\s*:\s*"(ES|RS)/.test(fromB64url(token.split(".")[0] ?? "").toString("utf8"))) return { kind: "invalid" };
    }
    const key = createHash("sha256").update(token).digest("hex");
    const hit = this.cache.get(key);
    if (hit && hit.until > now) return hit.id ? { kind: "user", id: hit.id } : { kind: "invalid" };
    const base = (this.env.SUPABASE_URL || this.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, "");
    const apikey = (this.env.SUPABASE_ANON_KEY || this.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON).trim();
    let id: string | null = null;
    try {
      const r = await (this.f ?? globalThis.fetch)(`${base}/auth/v1/user`, { headers: { apikey, authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(3000) });
      if (r.status >= 500) return { kind: "unavailable" };
      if (r.ok) { const u = (await r.json()) as { id?: string }; id = u?.id && UUID.test(u.id) ? u.id : null; }
    } catch { return { kind: "unavailable" }; }
    const exp = expOf(token);
    this.cache.set(key, { id, until: Math.min(now + (id ? this.ttlMs : 30_000), exp ?? Infinity) });
    if (this.cache.size > 5000) for (const [k, v] of this.cache) if (v.until <= now) this.cache.delete(k);
    return id ? { kind: "user", id } : { kind: "invalid" };
  }
}
