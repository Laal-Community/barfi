import { describe, expect, it } from "vitest";
import { DEFAULT_LIVE_MODEL, DEFAULT_LIVE_VOICE, LiveError, buildLiveSetup, classifyLiveHttp, liveConfig, mintLiveToken } from "./live";
import { buildLiveSystemPrompt, buildSystemPrompt } from "./prompts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
const C = { key: "k", model: DEFAULT_LIVE_MODEL, voice: DEFAULT_LIVE_VOICE };
const ctx = { level: "beginner" as const, lang: "fa" as const, sessionId: "s1" };

describe("Gemini Live token (server)", () => {
  it("config: needs GEMINI_API_KEY, can be turned off, model/voice overridable", () => {
    expect(liveConfig({})).toBeNull();
    expect(liveConfig({ GEMINI_API_KEY: "x", GEMINI_LIVE_ENABLED: "0" })).toBeNull();
    expect(liveConfig({ GEMINI_API_KEY: "x" })).toEqual({ key: "x", model: "gemini-4-live", voice: "Sulafat" });
    expect(liveConfig({ GEMINI_API_KEY: "x", GEMINI_LIVE_MODEL: "models/gemini-live-1", GEMINI_LIVE_VOICE: "Kore" })).toMatchObject({ model: "gemini-live-1", voice: "Kore" });
  });
  it("setup: audio only, the voice, both transcriptions, and Barfi's persona from the same prompt module", () => {
    const s = buildLiveSetup(C, ctx);
    expect(s.generationConfig.responseModalities).toEqual(["AUDIO"]);
    expect(s.inputAudioTranscription).toEqual({});
    const live = s.systemInstruction.parts[0].text;
    const turns = buildSystemPrompt(ctx);
    // same persona and level lines as the recorded-turn prompt
    expect(live.split("\n")[0]).toBe(turns.split("\n")[0]);
    expect(live.split("\n")[2]).toBe(turns.split("\n")[2]);
    expect(live).toMatch(/ONE short follow-up question/);
    expect(live).toMatch(/echo their idea correctly/); // small slips: a casual recast at most
    expect(live).toMatch(/BIG mistake.*correct it out loud.*try again/); // big mistakes: spoken correction + one retry
    expect(live).not.toMatch(/JSON/);
    expect(buildLiveSystemPrompt({ ...ctx, lang: "ps" })).toMatch(/Pashto \(Afghan Pashto/);
  });
  it("mints one use, a minute to start, life bounded by the call; returns the token name", async () => {
    let body: Record<string, unknown> = {};
    const now = 1_000_000;
    const g = await mintLiveToken(C, ctx, now + 300_000, (async (_u: unknown, init?: RequestInit) => { body = JSON.parse(String(init?.body)); return json({ name: "auth_tokens/abc" }); }) as typeof fetch, now);
    expect(g).toMatchObject({ token: "auth_tokens/abc", model: "gemini-4-live", startBy: now + 60_000, expiresAt: now + 330_000 });
    expect(body.uses).toBe(1);
    expect(Date.parse(String(body.newSessionExpireTime))).toBe(now + 60_000);
  });
  it("classifies failures so the app falls back: 429/RESOURCE_EXHAUSTED quota, 5xx unavailable, timeout", async () => {
    expect(classifyLiveHttp(429, "")).toBe("quota");
    expect(classifyLiveHttp(400, '{"error":{"status":"RESOURCE_EXHAUSTED"}}')).toBe("quota");
    expect(classifyLiveHttp(503, "")).toBe("unavailable");
    expect(classifyLiveHttp(403, "")).toBe("auth");
    await expect(mintLiveToken(C, ctx, 0, (async () => json({ error: { status: "RESOURCE_EXHAUSTED", message: "secret detail" } }, 429)) as typeof fetch)).rejects.toMatchObject({ kind: "quota", message: "token 429: RESOURCE_EXHAUSTED" });
    const slow = (async (_u: unknown, init?: RequestInit) => new Promise((_r, rej) => init?.signal?.addEventListener("abort", () => rej(Object.assign(new Error("t"), { name: "TimeoutError" }))))) as typeof fetch;
    const e = await mintLiveToken(C, ctx, 0, slow, Date.now(), 20).catch((x) => x);
    expect(e).toBeInstanceOf(LiveError);
    expect(e.kind).toBe("timeout");
  });
});
