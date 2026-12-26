// Server-side sign-in check and the service-role session opening (fetch mocked).
import { describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { AuthVerifier, bearer, verifyHs256 } from "./auth";
import { openSession } from "./store";

const U = "00000000-0000-4000-8000-000000000001";
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt(claims: Record<string, unknown>, secret: string, alg = "HS256") {
  const h = b64({ alg, typ: "JWT" }), p = b64(claims);
  return `${h}.${p}.${createHmac("sha256", secret).update(`${h}.${p}`).digest("base64url")}`;
}
const exp = () => Math.floor(Date.now() / 1000) + 3600;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("bearer", () => {
  it("reads the token", () => {
    expect(bearer("Bearer abc")).toBe("abc");
    expect(bearer("Basic abc")).toBe("");
    expect(bearer(undefined)).toBe("");
  });
});

describe("verifyHs256", () => {
  const good = { sub: U, exp: exp(), aud: "authenticated", role: "authenticated" };
  it("accepts a genuine learner token", () => expect(verifyHs256(jwt(good, "s"), "s")?.sub).toBe(U));
  it("rejects wrong secret, expired, anon role, alg none", () => {
    expect(verifyHs256(jwt(good, "x"), "s")).toBeNull();
    expect(verifyHs256(jwt({ ...good, exp: 10 }, "s"), "s")).toBeNull();
    expect(verifyHs256(jwt({ ...good, role: "anon" }, "s"), "s")).toBeNull();
    const [, p, sig] = jwt(good, "s").split(".");
    expect(verifyHs256(`${b64({ alg: "none" })}.${p}.${sig}`, "s")).toBeNull();
  });
});

describe("AuthVerifier", () => {
  it("guest without a token", async () => {
    expect(await new AuthVerifier({}, vi.fn() as unknown as typeof fetch).caller(undefined)).toEqual({ kind: "guest" });
  });
  it("verifies locally with SUPABASE_JWT_SECRET (no network)", async () => {
    const f = vi.fn();
    const v = new AuthVerifier({ SUPABASE_JWT_SECRET: "s" }, f as unknown as typeof fetch);
    expect(await v.caller(`Bearer ${jwt({ sub: U, exp: exp(), aud: "authenticated", role: "authenticated" }, "s")}`)).toEqual({ kind: "user", id: U });
    expect(await v.caller(`Bearer ${jwt({ sub: U, exp: exp(), aud: "authenticated", role: "authenticated" }, "wrong")}`)).toEqual({ kind: "invalid" });
    expect(f).not.toHaveBeenCalled();
  });
  it("asks Supabase otherwise, and caches the answer", async () => {
    const f = vi.fn(async () => json({ id: U }));
    const v = new AuthVerifier({ SUPABASE_URL: "https://x.supabase.co" }, f as unknown as typeof fetch);
    const t = `Bearer ${jwt({ sub: U, exp: exp() }, "whatever")}`;
    expect(await v.caller(t)).toEqual({ kind: "user", id: U });
    expect(await v.caller(t)).toEqual({ kind: "user", id: U });
    expect(f).toHaveBeenCalledTimes(1);
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe("https://x.supabase.co/auth/v1/user");
  });
  it("invalid token → invalid; Supabase down → unavailable", async () => {
    expect(await new AuthVerifier({}, (async () => json({}, 401)) as unknown as typeof fetch).caller("Bearer abc")).toEqual({ kind: "invalid" });
    expect(await new AuthVerifier({}, (async () => json({}, 500)) as unknown as typeof fetch).caller("Bearer abc")).toEqual({ kind: "unavailable" });
    expect(await new AuthVerifier({}, (async () => { throw new Error("down"); }) as unknown as typeof fetch).caller("Bearer abc")).toEqual({ kind: "unavailable" });
  });
});

describe("openSession (service role)", () => {
  const env = { SUPABASE_SERVICE_ROLE_KEY: "sb_secret_x", SUPABASE_URL: "https://x.supabase.co" };
  it("is off without the key", async () => expect(await openSession(U, U, "beginner", false, {})).toEqual({ kind: "off" }));
  it("calls tutor_open and returns the database's times", async () => {
    const f = vi.fn(async (_u: string, _i?: RequestInit) => json({ ok: true, id: U, started_at: 1000, ends_at: 301000 }));
    expect(await openSession(U, U, "beginner", false, env, f as unknown as typeof fetch)).toEqual({ kind: "opened", startedAt: 1000, endsAt: 301000 });
    expect(f.mock.calls[0][0]).toBe("https://x.supabase.co/rest/v1/rpc/tutor_open");
    expect(JSON.parse(String(f.mock.calls[0][1]!.body))).toEqual({ p_user: U, p_session: U, p_level: "beginner", p_replace: false });
    expect((f.mock.calls[0][1]!.headers as Record<string, string>).authorization).toBeUndefined();
  });
  it("reports conflicts (live session, or the unique index) and errors", async () => {
    expect(await openSession(U, U, "beginner", false, env, (async () => json({ ok: false, conflict: true, id: "x", ends_at: 5 })) as unknown as typeof fetch)).toEqual({ kind: "conflict", id: "x", endsAt: 5 });
    expect((await openSession(U, U, "beginner", false, env, (async () => json({ code: "23505" }, 409)) as unknown as typeof fetch)).kind).toBe("conflict");
    expect((await openSession(U, U, "beginner", false, env, (async () => json({ code: "42883" }, 404)) as unknown as typeof fetch)).kind).toBe("error");
  });
});
