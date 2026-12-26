// The tutor's HTTP client: retries, busy waits, token refresh, offline handling and the on-device review fallback.
import { describe, expect, it, vi } from "vitest";
import { createHttpTutor, problemOf, tokenClaims, type HttpTutorDeps } from "./conversation";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
function deps(responses: (Response | Error)[], over: Partial<HttpTutorDeps> = {}) {
  const f = vi.fn(async (_u: string | URL | Request, _i?: RequestInit) => { const r = responses.shift(); if (!r || r instanceof Error) throw r ?? new Error("none"); return r; });
  const d: HttpTutorDeps = { url: "/api/tutor", fetch: f as unknown as typeof fetch, token: vi.fn(async (refresh?: boolean) => (refresh ? "fresh" : "old")), online: () => true, sleep: vi.fn(async () => undefined), now: () => Date.now(), ...over };
  return { d, f };
}
const reply = { say: "Hi", explain: null, correction: null, vocab: [], pronunciation: [], mood: "happy", levelHint: null };
const turnInput = { token: "t", history: [], text: "hello", secondsLeft: 200 };
const tokenFor = (c: object) => `${btoa(JSON.stringify(c)).replace(/=+$/, "")}.sig`;

describe("problemOf", () => {
  it("maps statuses to problems", () => {
    expect(problemOf(503, "not-configured")).toBe("unconfigured");
    expect(problemOf(429, "busy")).toBe("busy");
    expect(problemOf(429, "rate-limited")).toBe("rate-limited");
    expect(problemOf(409, "active-session")).toBe("busy");
    expect(problemOf(410)).toBe("session-over");
    expect(problemOf(404)).toBe("unavailable");
    expect(problemOf(500)).toBe("error");
  });
});

describe("createHttpTutor", () => {
  it("sends the sign-in token and the action", async () => {
    const { d, f } = deps([json({ reply, serverNow: 1, deadline: 2 })]);
    const r = await createHttpTutor(d).turn(turnInput);
    expect(r).toMatchObject({ ok: true, value: { reply: { say: "Hi" } } });
    const init = f.mock.calls[0][1]!;
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer old");
    expect(JSON.parse(String(init.body))).toMatchObject({ action: "turn", text: "hello" });
  });
  it("retries a turn after a network error and a 502", async () => {
    const { d, f } = deps([new Error("net"), json({ error: "upstream" }, 502), json({ reply, serverNow: 1, deadline: 2 })]);
    expect((await createHttpTutor(d).turn(turnInput)).ok).toBe(true);
    expect(f).toHaveBeenCalledTimes(3);
    expect(d.sleep).toHaveBeenCalledTimes(2);
  });
  it("does not retry a session that is over", async () => {
    const { d, f } = deps([json({ error: "session-over" }, 410)]);
    expect(await createHttpTutor(d).turn(turnInput)).toEqual({ ok: false, problem: "session-over" });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("waits once when the AI is busy", async () => {
    const { d } = deps([json({ error: "busy" }, 429, { "retry-after": "2" }), json({ reply, serverNow: 1, deadline: 2 })]);
    expect((await createHttpTutor(d).turn(turnInput)).ok).toBe(true);
    expect(d.sleep).toHaveBeenCalledWith(2000);
  });
  it("refreshes an expired sign-in once", async () => {
    const { d, f } = deps([json({ error: "sign-in" }, 401), json({ reply, serverNow: 1, deadline: 2 })]);
    expect((await createHttpTutor(d).turn(turnInput)).ok).toBe(true);
    expect((f.mock.calls[1][1]!.headers as Record<string, string>).authorization).toBe("Bearer fresh");
  });
  it("offline: says so without calling", async () => {
    const { d, f } = deps([], { online: () => false });
    expect(await createHttpTutor(d).turn(turnInput)).toEqual({ ok: false, problem: "offline" });
    expect(f).not.toHaveBeenCalled();
  });
  it("a static host without the function is 'unavailable'", async () => {
    const { d } = deps([new Response("<html>", { status: 200, headers: { "content-type": "text/html" } })]);
    expect(await createHttpTutor(d).start({ level: "beginner", lang: "fa" })).toEqual({ ok: false, problem: "unavailable" });
  });
  it("the review falls back to an on-device review when the server can't be reached", async () => {
    const token = tokenFor({ lvl: "intermediate", lang: "ps" });
    const { d } = deps([new Error("a"), new Error("b"), new Error("c"), new Error("d")]);
    const r = await createHttpTutor(d).reviewWithSource({ token, history: [{ role: "learner", text: "I like tea" }], notes: [] });
    expect(r.ok && r.value.source).toBe("device");
    expect(r.ok && r.value.review.suggestedLevel).toBe("intermediate");
  });
  it("status reads configured and server time", async () => {
    const { d } = deps([json({ configured: true, tts: false, live: true, serverNow: 123 })]);
    expect(await createHttpTutor(d).status()).toEqual({ configured: true, tts: false, live: true, serverNow: 123, problem: undefined });
  });
});

describe("tokenClaims", () => {
  it("reads level and language, defaults safely", () => {
    expect(tokenClaims(tokenFor({ lvl: "advanced", lang: "fa" }))).toEqual({ lvl: "advanced", lang: "fa" });
    expect(tokenClaims("!!!")).toBeNull();
  });
});

describe("ttsStream", () => {
  const input = { token: "t", text: "Great job!", rate: 1, lang: "en" as const };
  it("asks for stream: true and hands back the PCM chunks with their rate and provider", async () => {
    const body = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new Uint8Array(480)); c.enqueue(new Uint8Array(960)); c.close(); } });
    const { d, f } = deps([new Response(body, { status: 200, headers: { "content-type": "audio/pcm;rate=24000", "x-tts-provider": "aura" } })]);
    const r = await createHttpTutor(d).ttsStream!(input);
    expect(JSON.parse(String(f.mock.calls[0][1]!.body))).toMatchObject({ action: "tts", stream: true, text: "Great job!", lang: "en" });
    if (!r.ok || r.value.kind !== "pcm") throw new Error("expected pcm");
    expect(r.value).toMatchObject({ rate: 24000, provider: "aura" });
    const sizes: number[] = [];
    for await (const c of r.value.chunks) sizes.push(c.length);
    expect(sizes).toEqual([480, 960]);
  });
  it("takes the JSON answer of a voice that can't stream, and maps a 404 to unavailable", async () => {
    const { d } = deps([json({ provider: "google", mime: "audio/mpeg", audio: "AAAA", words: null }), json({ error: "no-cloud-voice" }, 404)]);
    const t = createHttpTutor(d);
    expect(await t.ttsStream!(input)).toMatchObject({ ok: true, value: { kind: "encoded", mime: "audio/mpeg" } });
    expect(await t.ttsStream!(input)).toEqual({ ok: false, problem: "unavailable" });
  });
});
