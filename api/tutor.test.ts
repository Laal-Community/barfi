// api/tutor.ts end to end with every outside call mocked (Gonka, Gemini, Supabase auth and tutor_open): the session
// rules (server-stamped five minutes, owner-bound token, one live session), fallback between providers, limits,
// validation and the error mapping the app relies on.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "./tutor";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const gonka = (content: string) => json({ choices: [{ finish_reason: "stop", message: { content } }] });
const gem = (text: string) => json({ candidates: [{ content: { parts: [{ text }] } }] });
const TURN = (say: string, extra: Record<string, unknown> = {}) => JSON.stringify({ say, explain: null, correction: null, vocab: [], pronunciation: [], mood: "happy", levelHint: null, ...extra });

interface Out { status: number; body: Record<string, unknown>; headers: Record<string, string>; bytes: number; chunks: number; ended: boolean }
let ipN = 0;
async function call(method: string, body?: unknown, headers: Record<string, string> = {}): Promise<Out> {
  const out: Out = { status: 0, body: {}, headers: {}, bytes: 0, chunks: 0, ended: false };
  const res = {
    status(c: number) { out.status = c; return res; },
    setHeader(n: string, v: string) { out.headers[n.toLowerCase()] = v; },
    json(b: unknown) { out.body = b as Record<string, unknown>; },
    write(c: Uint8Array) { out.bytes += c.length; out.chunks++; return true; },
    end() { out.ended = true; },
  };
  // every tutor action needs a signed-in learner: by default each test is its own learner (guest: true sends no token)
  const { guest, ...rest } = headers;
  const authz = guest ? {} : { authorization: `Bearer tok-${ipN}` };
  await handler({ method, body, headers: { "x-forwarded-for": headers.ip ?? `10.0.0.${ipN}`, ...authz, ...rest } }, res);
  return out;
}

let routes: { aura?: () => Response; gonka: () => Response | Promise<Response>; gemini: () => Response | Promise<Response>; user: (init?: RequestInit) => Response; open: () => Response; live?: (init?: RequestInit) => Response | Promise<Response>; quota: (body: { p_kind: string; p_take: boolean }) => Response };
/** A learner id per sign-in token, so learners from different tests never share a live session. */
const idOf = (init?: RequestInit) => {
  const t = String((init?.headers as Record<string, string> | undefined)?.authorization ?? "");
  const n = [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0").slice(-12)}`;
};
const superQuota = (b: { p_kind: string }) => json({ ok: true, plan: "super", kind: b.p_kind, used: 0, limit: 2, remaining: 2, reset_at: Date.now() + 3600_000, call_seconds: 300, super_until: 253402300799000 });
const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
  const u = String(url);
  if (u.includes("/chat/completions")) return routes.gonka();
  if (u.includes("/v1beta/auth_tokens")) return (routes.live ?? (() => json({ name: "auth_tokens/eph-1" })))(init);
  if (u.includes("generativelanguage")) return routes.gemini();
  if (u.endsWith("/auth/v1/user")) return routes.user(init);
  if (u.includes("/rpc/tutor_quota")) return routes.quota(JSON.parse(String(init?.body ?? "{}")));
  if (u.includes("/rpc/tutor_open")) return routes.open();
  if (u.includes("/rpc/log_client_error")) return json("logged");
  if (u.includes("/ai/run/@cf/deepgram")) return routes.aura ? routes.aura() : new Response("no", { status: 500 });
  throw new Error(`unexpected fetch ${u}`);
});

beforeEach(() => {
  ipN++;
  vi.stubGlobal("fetch", fetchMock);
  for (const k of ["GROQ_API_KEY", "CF_ACCOUNT_ID", "CF_API_TOKEN", "GONKA2_API_KEY", "GEMINI_API_KEY", "TUTOR_PROVIDERS", "ELEVENLABS_API_KEY"]) vi.stubEnv(k, ""); // the sandbox may have real provider vars
  vi.stubEnv("GONKA_API_KEY", "gk"); vi.stubEnv("GONKA_BASE_URL", "https://proxy.gonkabroker.com/v1"); vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("TUTOR_SESSION_SECRET", "test-secret"); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", ""); vi.stubEnv("SUPABASE_JWT_SECRET", "");
  vi.stubEnv("TUTOR_PROVIDER", ""); vi.stubEnv("TUTOR_REQUIRE_SIGNIN", ""); vi.stubEnv("GONKA_MAX_RPM", "1000");
  routes = { gonka: () => gonka(TURN("Hello! I am Barfi. What is your name?")), gemini: () => gem(TURN("Gemini here. How are you?")), user: (init) => json({ id: idOf(init) }), quota: superQuota, open: () => json({ ok: true, id: "x", started_at: Date.now() - 2000, ends_at: Date.now() - 2000 + 300_000 }) };
  fetchMock.mockClear();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("GET and configuration", () => {
  it("reports configured and the server time", async () => {
    const r = await call("GET");
    expect(r.body).toMatchObject({ configured: true, tts: false });
    expect(Math.abs(Number(r.body.serverNow) - Date.now())).toBeLessThan(5000);
  });
  it("503 not-configured without any LLM key", async () => {
    vi.stubEnv("GONKA_API_KEY", "");
    expect((await call("POST", { action: "start" })).body).toEqual({ error: "not-configured" });
  });
  it("CORS only for allowed origins", async () => {
    expect((await call("OPTIONS", undefined, { origin: "https://localhost" })).headers["access-control-allow-origin"]).toBe("https://localhost");
    expect((await call("OPTIONS", undefined, { origin: "https://evil.example" })).headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("a session (Super learner)", () => {
  it("start → turn → review", async () => {
    const s = await call("POST", { action: "start", level: "beginner", lang: "fa" });
    expect(s.status).toBe(200);
    expect(Number(s.body.deadline) - Number(s.body.startedAt)).toBe(300_000);
    expect((s.body.reply as { say: string }).say).toMatch(/Barfi/);
    routes.gonka = () => gonka(TURN("Nice to meet you, Ali! Where are you from?", { correction: { said: "my name Ali", better: "My name is Ali.", why: "x", kind: "grammar" } }));
    const t = await call("POST", { action: "turn", token: s.body.token, history: [{ role: "barfi", text: "What is your name?" }], text: "my name Ali", secondsLeft: 999 });
    expect(t.status).toBe(200);
    expect(t.body.reply).toMatchObject({ correction: { better: "My name is Ali." } });
    expect(Number(t.body.secondsLeft)).toBeLessThanOrEqual(300);
    routes.gonka = () => gonka(JSON.stringify({ summary: "خوب", wentWell: ["x"], corrections: [], vocab: [], pronunciation: [], nextPractice: "y", score: 66, suggestedLevel: "beginner" }));
    const r = await call("POST", { action: "review", token: s.body.token, history: [{ role: "learner", text: "my name Ali" }], notes: [] });
    expect(r.body).toMatchObject({ source: "model", review: { score: 66 } });
  });
  it("refuses a second live session from the same caller unless replace is asked", async () => {
    const first = await call("POST", { action: "start" });
    expect(first.status).toBe(200);
    const second = await call("POST", { action: "start" });
    expect(second).toMatchObject({ status: 409, body: { error: "active-session" } });
    const replaced = await call("POST", { action: "start", replace: true });
    expect(replaced.status).toBe(200);
    // the replaced session's token is no longer answered
    expect((await call("POST", { action: "turn", token: first.body.token, text: "hi" })).body.error).toBe("session-over");
  });
  it("refuses turns after the deadline + grace (server clock), but still writes the review", async () => {
    const s = await call("POST", { action: "start" });
    vi.useFakeTimers({ now: Number(s.body.deadline) + 16_000, toFake: ["Date"] });
    const t = await call("POST", { action: "turn", token: s.body.token, text: "hello", secondsLeft: 100 });
    expect(t).toMatchObject({ status: 410, body: { error: "session-over" } });
    routes.gonka = () => gonka("not json at all");
    const r = await call("POST", { action: "end", token: s.body.token, history: [{ role: "learner", text: "hello there" }], notes: [] });
    expect(r.status).toBe(200);
    expect(r.body.source).toBe("fallback");
  });
  it("rejects forged and foreign tokens", async () => {
    expect((await call("POST", { action: "turn", token: "abc.def", text: "hi" })).status).toBe(401);
    const s = await call("POST", { action: "start" });
    vi.stubEnv("TUTOR_SESSION_SECRET", "other");
    expect((await call("POST", { action: "turn", token: s.body.token, text: "hi" })).status).toBe(401);
  });
  it("guests are asked to sign in (every tutor action, Text Barfi included)", async () => {
    expect((await call("POST", { action: "start" }, { guest: "1" })).body).toEqual({ error: "sign-in" });
    expect((await call("POST", { action: "chat", lang: "fa", messages: [{ role: "user", text: "hi" }] }, { guest: "1" })).body).toEqual({ error: "sign-in" });
    expect((await call("POST", { action: "quota" }, { guest: "1" })).status).toBe(401);
  });
  it("TUTOR_REQUIRE_SIGNIN=1 turns guests away", async () => {
    vi.stubEnv("TUTOR_REQUIRE_SIGNIN", "1");
    expect((await call("POST", { action: "start" }, { guest: "1" })).body).toEqual({ error: "sign-in" });
  });
});

describe("plans: free and Super limits (public.tutor_quota)", () => {
  const freeQuota = (left: { call: number; chat: number }) => (b: { p_kind: string; p_take: boolean }) => {
    const k = b.p_kind as "call" | "chat";
    const lim = k === "call" ? 1 : 5;
    const ok = left[k] > 0;
    if (ok && b.p_take) left[k]--;
    return json({ ok, plan: "free", kind: k, used: lim - left[k], limit: lim, remaining: left[k], reset_at: Date.now() + 3600_000, call_seconds: 120, super_until: null });
  };
  it("free: the call lasts 2 minutes (deadline, Live token), is counted once, and the second call is refused with an upsell answer", async () => {
    vi.stubEnv("GEMINI_API_KEY", "gem-key");
    const left = { call: 1, chat: 5 };
    routes.quota = freeQuota(left);
    routes.live = () => json({ name: "auth_tokens/eph-free" });
    const s = await call("POST", { action: "start", level: "beginner", lang: "fa", live: true });
    expect(s.status).toBe(200);
    expect(Number(s.body.deadline) - Number(s.body.startedAt)).toBe(120_000);
    expect(s.body.quota).toMatchObject({ plan: "free", remaining: 0 });
    const mintReq = fetchMock.mock.calls.find(([u]) => String(u).includes("auth_tokens"));
    const expire = JSON.parse(String((mintReq?.[1] as RequestInit).body)).expireTime;
    expect(Date.parse(expire) - Number(s.body.deadline)).toBeLessThanOrEqual(31_000);
    expect(left.call).toBe(0);
    // ended; the next call today is refused
    expect((await call("POST", { action: "end", token: s.body.token, history: [{ role: "learner", text: "hello there" }], notes: [] })).status).toBe(200);
    const again = await call("POST", { action: "start", replace: true });
    expect(again).toMatchObject({ status: 429, body: { error: "limit", plan: "free", remaining: 0 } });
    expect(Number(again.headers["retry-after"])).toBeGreaterThan(0);
  });
  it("free: turns and Live tokens are refused once the 2 minutes (+ grace) are over", async () => {
    vi.stubEnv("GEMINI_API_KEY", "gem-key");
    routes.quota = freeQuota({ call: 1, chat: 5 });
    const s = await call("POST", { action: "start" });
    vi.useFakeTimers({ now: Number(s.body.startedAt) + 120_000 + 16_000, toFake: ["Date"] });
    const late = await call("POST", { action: "turn", token: s.body.token, text: "hello", secondsLeft: 10 });
    expect(late.body).toMatchObject({ error: "session-over" });
    expect(late.status).toBe(410);
    expect((await call("POST", { action: "live", token: s.body.token })).status).toBe(410);
  });
  it("free: five messages, counted only when Barfi answers; then the upsell answer with the numbers", async () => {
    const left = { call: 1, chat: 5 };
    routes.quota = freeQuota(left);
    routes.gonka = () => gonka("Hello!");
    for (let i = 4; i >= 0; i--) {
      const r = await call("POST", { action: "chat", lang: "fa", messages: [{ role: "user", text: "hi" }] });
      expect(r).toMatchObject({ status: 200, body: { quota: { plan: "free", remaining: i } } });
    }
    const r = await call("POST", { action: "chat", lang: "fa", messages: [{ role: "user", text: "hi" }] });
    expect(r).toMatchObject({ status: 429, body: { error: "limit", plan: "free", remaining: 0, limit: 5 } });
  });
  it("Super: when used up only 'busy' with no counts or limits in the answer; quota shows no counter", async () => {
    routes.quota = (b) => json({ ok: false, plan: "super", kind: b.p_kind, used: 30, limit: 30, remaining: 0, reset_at: Date.now() + 600_000, call_seconds: 300, super_until: 253402300799000 });
    const r = await call("POST", { action: "chat", lang: "fa", messages: [{ role: "user", text: "hi" }] });
    expect(r).toMatchObject({ status: 429, body: { error: "busy", plan: "super" } });
    expect(JSON.stringify(r.body)).not.toMatch(/remaining|limit|used/);
    const q = await call("POST", { action: "quota" });
    expect(q.body).toMatchObject({ plan: "super", call: { plan: "super" }, chat: { plan: "super" } });
    expect(JSON.stringify(q.body)).not.toMatch(/remaining|limit|used/);
  });
  it("Super: 5-minute calls", async () => {
    const s = await call("POST", { action: "start" });
    expect(Number(s.body.deadline) - Number(s.body.startedAt)).toBe(300_000);
    expect(s.body.quota).toEqual({ plan: "super", superUntil: 253402300799000 });
  });
  it("before migration 0020 (function missing) the free limits apply in memory", async () => {
    routes.quota = () => json({ code: "PGRST202", message: "Could not find the function public.tutor_quota" }, 404);
    const s = await call("POST", { action: "start" });
    expect(s.status).toBe(200);
    expect(Number(s.body.deadline) - Number(s.body.startedAt)).toBe(120_000);
    expect((await call("POST", { action: "end", token: s.body.token, history: [{ role: "learner", text: "hello there" }], notes: [] })).status).toBe(200);
    expect((await call("POST", { action: "start", replace: true })).body).toMatchObject({ error: "limit", plan: "free" });
  });
});

describe("a signed-in learner", () => {
  const auth = { authorization: "Bearer learner-token" };
  it("the session is opened in the database with its clock, and the token only works for this learner", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_x");
    const dbStart = Date.now() - 2000;
    routes.open = () => json({ ok: true, id: "x", started_at: dbStart, ends_at: dbStart + 300_000 });
    const s = await call("POST", { action: "start", level: "intermediate" }, { ...auth, ip: "10.1.1.1" });
    expect(s.status).toBe(200);
    expect(s.body.startedAt).toBe(dbStart);
    // a guest (or someone else) holding the token is refused
    expect((await call("POST", { action: "turn", token: s.body.token, text: "hi" }, { ip: "10.1.1.2" })).status).toBe(401);
    expect((await call("POST", { action: "turn", token: s.body.token, text: "hi" }, { guest: "1", ip: "10.1.1.4" })).status).toBe(401);
    expect((await call("POST", { action: "turn", token: s.body.token, text: "hi" }, { ...auth, ip: "10.1.1.3" })).status).toBe(200);
  });
  it("409 when the database already has a live session (another device)", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_x");
    routes.open = () => json({ ok: false, conflict: true, id: "y", ends_at: Date.now() + 100_000 });
    const s = await call("POST", { action: "start" }, { authorization: "Bearer other-token" });
    expect(s).toMatchObject({ status: 409, body: { error: "active-session" } });
  });
  it("an invalid sign-in token is refused (the app refreshes it)", async () => {
    routes.user = () => json({ msg: "bad jwt" }, 401);
    expect((await call("POST", { action: "start" }, { authorization: "Bearer expired-token" })).body).toEqual({ error: "sign-in" });
  });
});

describe("providers", () => {
  it("falls back from Gonka (429, free key) to Gemini", async () => {
    vi.stubEnv("GEMINI_API_KEY", "gem");
    routes.gonka = () => json({ error: { type: "rate_limit_error" } }, 429);
    const s = await call("POST", { action: "start" });
    expect(s.status).toBe(200);
    expect((s.body.reply as { say: string }).say).toMatch(/Gemini/);
  });
  it("busy (429 + Retry-After) when the only provider is rate limited", async () => {
    vi.stubEnv("GONKA_MODEL", "only-gonka");
    routes.gonka = () => json({ error: { type: "rate_limit_error" } }, 429);
    const r = await call("POST", { action: "start" });
    expect(r).toMatchObject({ status: 429, body: { error: "busy" } });
    expect(r.headers["retry-after"]).toBe("10");
  });
  it("502 upstream on a provider outage", async () => {
    vi.stubEnv("GONKA_MODEL", "down-model");
    routes.gonka = () => json({ error: { code: "model_unavailable" } }, 503);
    expect((await call("POST", { action: "start" })).body).toEqual({ error: "upstream" });
  });
});

describe("validation", () => {
  it("bad JSON, bad action, oversized body", async () => {
    expect((await call("POST", "{oops")).body).toEqual({ error: "bad-json" });
    expect((await call("POST", { action: "hack" })).body).toEqual({ error: "bad-action" });
    expect((await call("POST", JSON.stringify({ action: "turn", text: "x".repeat(70_000) }))).status).toBe(413);
    expect((await call("POST", { action: "start", level: "expert" })).body).toEqual({ error: "bad-level" });
  });
});

describe("Gemini Live call (primary) with recorded-turn fallback", () => {
  const liveEnv = () => { vi.stubEnv("GEMINI_API_KEY", "gm-key"); vi.stubEnv("TUTOR_PROVIDERS", "gonka"); };
  it("GET reports live only when a Gemini key is set (and not turned off)", async () => {
    expect((await call("GET")).body.live).toBe(false);
    liveEnv();
    expect((await call("GET")).body.live).toBe(true);
    vi.stubEnv("GEMINI_LIVE_ENABLED", "0");
    expect((await call("GET")).body.live).toBe(false);
  });
  it("start {live:true} mints a one-use token locked to the model and Barfi's setup; no LLM intro; the key is never returned", async () => {
    liveEnv();
    let sent: Record<string, unknown> = {}, key = "";
    routes.live = (init?: RequestInit) => {
      sent = JSON.parse(String(init?.body)); key = String((init?.headers as Record<string, string>)["x-goog-api-key"]);
      return json({ name: "auth_tokens/eph-1" });
    };
    const s = await call("POST", { action: "start", level: "beginner", lang: "ps", live: true });
    expect(s.status).toBe(200);
    expect(s.body.reply).toBeNull();
    expect(s.body.live).toMatchObject({ token: "auth_tokens/eph-1", model: "gemini-4-live" });
    expect(JSON.stringify(s.body)).not.toContain("gm-key");
    expect(key).toBe("gm-key");
    expect(sent.uses).toBe(1);
    const setup = sent.bidiGenerateContentSetup as { model: string; systemInstruction: { parts: { text: string }[] }; generationConfig: { speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: string } } } } };
    expect(setup.model).toBe("models/gemini-4-live");
    expect(setup.systemInstruction.parts[0].text).toMatch(/You are Barfi[\s\S]*ONE short follow-up question[\s\S]*Pashto/);
    expect(setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe("Sulafat");
    const life = Date.parse(String(sent.expireTime)) - Date.now();
    expect(life).toBeGreaterThan(4 * 60_000); expect(life).toBeLessThanOrEqual(7 * 60_000);
    expect(Date.parse(String(sent.newSessionExpireTime)) - Date.now()).toBeLessThanOrEqual(60_000);
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/chat/completions"))).toBe(false);
  });
  it("quota / 429 / unavailable on the token → the normal opening line (recorded-turn flow), live null", async () => {
    liveEnv();
    for (const bad of [() => json({ error: { code: 429, status: "RESOURCE_EXHAUSTED" } }, 429), () => json({ error: { status: "UNAVAILABLE" } }, 503)]) {
      ipN++;
      routes.live = bad;
      const s = await call("POST", { action: "start", level: "beginner", lang: "fa", live: true });
      expect(s.status).toBe(200);
      expect(s.body.live).toBeNull();
      expect((s.body.reply as { say: string }).say).toMatch(/Barfi/);
    }
  });
  it("action live re-mints for the same session; intro gives the opening line for a fallback", async () => {
    liveEnv();
    const s = await call("POST", { action: "start", level: "beginner", lang: "fa", live: true });
    const again = await call("POST", { action: "live", token: s.body.token });
    expect(again.status).toBe(200);
    expect((again.body.live as { token: string }).token).toBe("auth_tokens/eph-1");
    routes.live = () => json({ error: { status: "RESOURCE_EXHAUSTED" } }, 429);
    expect((await call("POST", { action: "live", token: s.body.token })).body).toEqual({ error: "live-unavailable" });
    const intro = await call("POST", { action: "intro", token: s.body.token });
    expect(intro.status).toBe(200);
    expect((intro.body.reply as { say: string }).say).toMatch(/Barfi/);
    expect((await call("POST", { action: "intro", token: "bad.token" })).status).toBe(401);
  });
});

describe("tts streaming (stream: true)", () => {
  const pcm = (...parts: number[]) => new ReadableStream<Uint8Array>({ start(c) { for (const n of parts) c.enqueue(new Uint8Array(n)); c.close(); } });
  it("pipes raw 24 kHz PCM chunk by chunk with the provider header; without stream the JSON answer is unchanged", async () => {
    vi.stubEnv("CF_ACCOUNT_ID", "acct"); vi.stubEnv("CF_API_TOKEN", "tok");
    const s = await call("POST", { action: "start", level: "beginner", lang: "fa" });
    routes.aura = () => new Response(pcm(4800, 4800, 1200), { status: 200 });
    const r = await call("POST", { action: "tts", token: s.body.token, text: "Great job! Say it again.", rate: 1, lang: "en", stream: true }, { origin: "https://barfiaf.vercel.app" });
    expect(r.status).toBe(200);
    expect(r.headers["content-type"]).toBe("audio/pcm;rate=24000");
    expect(r.headers["x-tts-provider"]).toBe("aura");
    expect(r.headers["access-control-expose-headers"]).toBe("X-Tts-Provider");
    expect(r).toMatchObject({ bytes: 10800, chunks: 3, ended: true });
    // an old app without stream: still the JSON line (an MP3 from Aura)
    const mp3 = new Uint8Array(6000); mp3.set([0xff, 0xfb, 0x30, 0x64]);
    routes.aura = () => new Response(mp3, { status: 200 });
    const j = await call("POST", { action: "tts", token: s.body.token, text: "Another line here.", rate: 1, lang: "en" });
    expect(j.body).toMatchObject({ provider: "aura", mime: "audio/mpeg" });
  });
  it("no cloud voice for the language: 404 JSON, never a stream", async () => {
    vi.stubEnv("CF_ACCOUNT_ID", "acct"); vi.stubEnv("CF_API_TOKEN", "tok");
    const s = await call("POST", { action: "start", level: "beginner", lang: "fa" });
    const r = await call("POST", { action: "tts", token: s.body.token, text: "سلام", rate: 1, lang: "fa", stream: true });
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ error: "no-cloud-voice" });
  });
});
