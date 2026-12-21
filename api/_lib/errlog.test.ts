// Server-side error logging (api/_lib/errlog.ts): off without the service key, never throws, sends no learner data.
import { describe, expect, it, vi } from "vitest";
import { logServerError, serverErrorRequest } from "./errlog";

describe("serverErrorRequest", () => {
  it("is off without SUPABASE_SERVICE_ROLE_KEY", () => {
    expect(serverErrorRequest({ source: "api/teacher", message: "x" }, {})).toBeNull();
  });
  it("calls log_client_error with the service key, as platform 'server', with cut text", () => {
    const r = serverErrorRequest({ source: "api/teacher", message: "m".repeat(900), stack: "s".repeat(9000) },
      { SUPABASE_SERVICE_ROLE_KEY: "eyJabc", SUPABASE_URL: "https://x.supabase.co/", VERCEL_GIT_COMMIT_SHA: "abcdef123456" })!;
    expect(r.url).toBe("https://x.supabase.co/rest/v1/rpc/log_client_error");
    const h = r.init.headers as Record<string, string>;
    expect(h.apikey).toBe("eyJabc");
    expect(h.authorization).toBe("Bearer eyJabc");
    const body = JSON.parse(String(r.init.body));
    expect(body).toMatchObject({ p_platform: "server", p_source: "api/teacher", p_route: "/api/teacher", p_version: "abcdef1", p_user_agent: null });
    expect(body.p_message).toHaveLength(500);
    expect(body.p_stack).toHaveLength(4000);
  });
  it("sends new sb_secret_ keys without a bearer header", () => {
    const r = serverErrorRequest({ source: "s", message: "x" }, { SUPABASE_SERVICE_ROLE_KEY: "sb_secret_123" })!;
    expect((r.init.headers as Record<string, string>).authorization).toBeUndefined();
  });
});

describe("logServerError", () => {
  it("never throws when the network fails", async () => {
    const f = vi.fn(async () => { throw new Error("down"); }) as unknown as typeof fetch;
    await expect(logServerError({ source: "s", message: "x" }, { SUPABASE_SERVICE_ROLE_KEY: "k" }, f)).resolves.toBe(false);
  });
  it("does nothing without the key", async () => {
    const f = vi.fn() as unknown as typeof fetch;
    expect(await logServerError({ source: "s", message: "x" }, {}, f)).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });
  it("reports success", async () => {
    const f = vi.fn(async () => new Response("\"logged\"", { status: 200 })) as unknown as typeof fetch;
    expect(await logServerError({ source: "s", message: "x" }, { SUPABASE_SERVICE_ROLE_KEY: "k" }, f)).toBe(true);
  });
});
