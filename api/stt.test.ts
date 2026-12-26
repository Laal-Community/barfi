// api/stt.ts with Groq and Supabase mocked: only inside a live session, audio checked, never stored, falls back cleanly.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler, { validateStt } from "./stt";
import { signSession } from "./_lib/tutor/session";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const SID = "10000000-0000-4000-8000-000000000077";
const token = (over: Record<string, unknown> = {}) => signSession({ sid: SID, sub: "", lvl: "beginner", lang: "fa", iat: Date.now() - 1000, exp: Date.now() - 1000 + 300_000, ...over } as never, "sec");
const audio = Buffer.alloc(4000, 7).toString("base64");
let n = 0;
async function call(method: string, body?: unknown) {
  const out = { status: 0, body: {} as Record<string, unknown> };
  const res = { status(c: number) { out.status = c; return res; }, setHeader() { /* */ }, json(b: unknown) { out.body = b as Record<string, unknown>; }, end() { /* */ } };
  await handler({ method, body, headers: { "x-forwarded-for": `10.2.0.${n}` } }, res);
  return out;
}
let groq: () => Response;
beforeEach(() => {
  n++;
  vi.stubEnv("GROQ_API_KEY", "gq"); vi.stubEnv("TUTOR_SESSION_SECRET", "sec");
  groq = () => json({ text: "I went to the bazaar", language: "english", duration: 1.5, segments: [{ avg_logprob: -0.05 }] });
  vi.stubGlobal("fetch", vi.fn(async (u: string) => (String(u).includes("/audio/transcriptions") ? groq() : json({}))));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("validateStt", () => {
  it("checks token, mime, size and base64", () => {
    expect(validateStt({ audio, mime: "audio/webm" })).toMatchObject({ ok: false, error: "no-session" });
    expect(validateStt({ token: "t", audio, mime: "video/mp4" })).toMatchObject({ ok: false, error: "bad-mime" });
    expect(validateStt({ token: "t", audio: "!!!", mime: "audio/webm" })).toMatchObject({ ok: false, error: "bad-audio" });
    expect(validateStt({ token: "t", audio: "AAAA", mime: "audio/webm" })).toMatchObject({ ok: false, error: "too-short" });
    expect(validateStt({ token: "t", audio: "A".repeat(2_100_000), mime: "audio/webm" })).toMatchObject({ ok: false, status: 413 });
    const v = validateStt({ token: "t", audio: `data:audio/webm;base64,${audio}`, mime: "audio/webm;codecs=opus" });
    expect(v.ok && v.value).toMatchObject({ mime: "audio/webm", lang: "en" });
  });
});

describe("POST /api/stt", () => {
  it("transcribes inside a live session", async () => {
    const r = await call("POST", { token: token(), audio, mime: "audio/webm" });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ text: "I went to the bazaar", seconds: 1.5 });
    expect(Number(r.body.confidence)).toBeGreaterThan(0.9);
  });
  it("refuses after the session is over and with a forged token", async () => {
    expect((await call("POST", { token: token({ iat: Date.now() - 400_000, exp: Date.now() - 100_000 }), audio, mime: "audio/webm" })).status).toBe(410);
    expect((await call("POST", { token: "x.y", audio, mime: "audio/webm" })).status).toBe(401);
  });
  it("a used-up quota answers stt-unavailable (the app falls back to typing)", async () => {
    groq = () => json({ error: { message: "requests per day (RPD)" } }, 429);
    expect((await call("POST", { token: token(), audio, mime: "audio/webm" })).body).toEqual({ error: "stt-unavailable" });
  });
  it("not configured without a Groq key", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    expect((await call("GET")).body).toEqual({ configured: false });
  });
});
