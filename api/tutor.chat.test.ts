// api/tutor.ts action "chat" (Text Barfi): a signed-in learner; answers through the provider chain without a session or clock,
// validates input, keeps the per-IP limit, maps provider limits to "busy", and never logs the learner's words.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "./tutor";
import { buildChatPrompt, cleanChatReply, validateChat, MAX_CHAT_INPUT } from "./_lib/tutor/chat";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const gonka = (content: string) => json({ choices: [{ finish_reason: "stop", message: { content } }] });

interface Out { status: number; body: Record<string, unknown>; headers: Record<string, string> }
let ipN = 0;
async function call(body: unknown, ip = `10.9.0.${ipN}`): Promise<Out> {
  const out: Out = { status: 0, body: {}, headers: {} };
  const res = {
    status(c: number) { out.status = c; return res; },
    setHeader(n: string, v: string) { out.headers[n.toLowerCase()] = v; },
    json(b: unknown) { out.body = b as Record<string, unknown>; },
    end() { /* 204 */ },
  };
  await handler({ method: "POST", body, headers: { "x-forwarded-for": ip, authorization: `Bearer chat-${ipN}` } }, res);
  return out;
}

let llm: () => Response;
const sent: { url: string; body: string }[] = [];
const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
  const u = String(url);
  sent.push({ url: u, body: String(init?.body ?? "") });
  if (u.includes("/chat/completions")) return llm();
  if (u.includes("/rpc/log_client_error")) return json("logged");
  if (u.endsWith("/auth/v1/user")) return json({ id: `00000000-0000-4000-8000-${String(ipN).padStart(12, "0")}` });
  if (u.includes("/rpc/tutor_quota")) return json({ ok: true, plan: "super", kind: "chat", used: 1, limit: 30, remaining: 29, reset_at: Date.now() + 3600_000, call_seconds: 300, super_until: 253402300799000 });
  throw new Error(`unexpected fetch ${u}`);
});

const SECRET_Q = "my-private-question-xyz";
const ask = (text: string, extra: Record<string, unknown> = {}) => ({ action: "chat", lang: "fa", messages: [{ role: "user", text }], ...extra });

beforeEach(() => {
  ipN++;
  sent.length = 0;
  vi.stubGlobal("fetch", fetchMock);
  for (const k of ["GROQ_API_KEY", "CF_ACCOUNT_ID", "CF_API_TOKEN", "GONKA2_API_KEY", "GEMINI_API_KEY", "TUTOR_PROVIDERS", "TUTOR_PROVIDER", "ELEVENLABS_API_KEY", "TUTOR_REQUIRE_SIGNIN"]) vi.stubEnv(k, "");
  vi.stubEnv("GONKA_API_KEY", "gk"); vi.stubEnv("GONKA_BASE_URL", "https://proxy.gonkabroker.com/v1"); vi.stubEnv("GONKA_MAX_RPM", "1000");
  vi.stubEnv("TUTOR_SESSION_SECRET", ""); // the text chat needs no session secret
  vi.stubEnv("SUPABASE_URL", "https://x.supabase.co"); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_x");
  llm = () => gonka("سلام! **Apple** یعنی سیب.");
  fetchMock.mockClear();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("Text Barfi chat action", () => {
  it("answers with { reply } (+ the plan) and no session, token or deadline", async () => {
    const r = await call(ask("Apple یعنی چه؟"));
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ reply: "سلام! **Apple** یعنی سیب.", quota: { plan: "super", superUntil: 253402300799000 } });
    const req = JSON.parse(sent.find((s) => s.url.includes("/chat/completions"))!.body);
    expect(req.messages[0].content).toContain("Barfi");
    expect(req.messages[0].content).toContain("Dari");
    expect(req.messages.at(-1)).toEqual({ role: "user", content: "Apple یعنی چه؟" });
    // Supabase gets only the counter calls (kind + take), never a word of the chat
    const toDb = sent.filter((s) => s.url.includes("supabase"));
    expect(toDb.every((s) => !s.body.includes("Apple"))).toBe(true);
    expect(toDb.filter((s) => s.url.includes("tutor_quota")).map((s) => JSON.parse(s.body))).toEqual([{ p_kind: "chat", p_take: false }, { p_kind: "chat", p_take: true }]);
  });
  it("sends only the last 10 messages as context", async () => {
    const messages = Array.from({ length: 15 }, (_, i) => ({ role: i % 2 ? "barfi" : "user", text: `m${i}` }));
    await call({ action: "chat", lang: "en", messages });
    const req = JSON.parse(sent.find((s) => s.url.includes("/chat/completions"))!.body);
    const texts = req.messages.slice(1).map((m: { content: string }) => m.content).join(" ");
    expect(texts).not.toContain("m4 ");
    expect(texts).toContain("m14");
    expect(req.messages[1].role).toBe("user");
  });
  it("400 for an empty or too long question", async () => {
    expect((await call(ask("   "))).body).toEqual({ error: "empty" });
    expect((await call(ask("x".repeat(MAX_CHAT_INPUT + 1)))).body).toEqual({ error: "too-long" });
    expect((await call({ action: "chat", messages: "hi" })).status).toBe(400);
  });
  it("busy (429 + Retry-After) when the providers are rate-limited", async () => {
    llm = () => json({ error: "slow down" }, 429);
    const r = await call(ask("hi"));
    expect(r.status).toBe(429);
    expect(r.body).toEqual({ error: "busy" });
    expect(r.headers["retry-after"]).toBeTruthy();
  });
  it("per-IP limit applies", async () => {
    let last: Out | null = null;
    for (let i = 0; i < 31; i++) last = await call(ask("hi"), "10.9.9.9");
    expect(last!.status).toBe(429);
    expect(last!.body).toEqual({ error: "rate-limited" });
  });
  it("never logs the learner's words or the answer when a provider fails", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    llm = () => json({ error: { message: `bad ${SECRET_Q}` } }, 500);
    const r = await call(ask(SECRET_Q));
    expect(r.status).toBe(502);
    const logged = [...err.mock.calls, ...log.mock.calls].flat().map(String).join(" ");
    expect(logged).not.toContain(SECRET_Q);
    const errorLogs = sent.filter((s) => s.url.includes("log_client_error"));
    for (const s of errorLogs) expect(s.body).not.toContain(SECRET_Q);
  });
  it("GET says the text chat is available", async () => {
    const out: Out = { status: 0, body: {}, headers: {} };
    const res = { status(c: number) { out.status = c; return res; }, setHeader() {}, json(b: unknown) { out.body = b as Record<string, unknown>; }, end() {} };
    await handler({ method: "GET", headers: {} }, res);
    expect(out.body).toMatchObject({ chat: true });
  });
});

describe("chat helpers", () => {
  it("validateChat keeps the language, drops bad messages and requires the learner's turn last", () => {
    const v = validateChat({ lang: "ps", messages: [{ role: "barfi", text: "hi" }, { role: "x", text: "?" }, { role: "user", text: " سلام " }] });
    expect(v).toEqual({ ok: true, value: { lang: "ps", messages: [{ role: "barfi", text: "hi" }, { role: "user", text: "سلام" }] } });
    expect(validateChat({ lang: "de", messages: [{ role: "user", text: "a" }] })).toMatchObject({ ok: true, value: { lang: "fa" } });
    expect(validateChat({ messages: [{ role: "user", text: "a" }, { role: "barfi", text: "b" }] })).toMatchObject({ ok: false, error: "empty" });
  });
  it("the prompt starts with the learner, names the reply language and never Barfi as بارفی", () => {
    const p = buildChatPrompt({ lang: "ps", messages: [{ role: "barfi", text: "hello" }, { role: "user", text: "q" }] });
    expect(p.messages).toEqual([{ role: "user", content: "q" }]);
    expect(p.system).toContain("Pashto");
    expect(p.system).toContain("برفي");
    expect(p.system).not.toContain("بارفی");
    expect(p.system).toMatch(/Never name, compare or recommend other language-learning apps/);
  });
  it("cleanChatReply removes hidden reasoning and HTML", () => {
    expect(cleanChatReply("<think>secret</think>Hi <b>there</b><script>x</script>")).toBe("Hi therex");
    expect(cleanChatReply("a\n\n\n\nb")).toBe("a\n\nb");
  });
});

describe("Text Barfi chat action, streamed", () => {
  async function callStream(body: unknown): Promise<{ status: number; headers: Record<string, string>; lines: Record<string, unknown>[]; json: Record<string, unknown> | null }> {
    const out = { status: 0, headers: {} as Record<string, string>, chunks: [] as string[], json: null as Record<string, unknown> | null };
    const dec = new TextDecoder();
    const res = {
      status(c: number) { out.status = c; return res; },
      setHeader(n: string, v: string) { out.headers[n.toLowerCase()] = v; },
      json(b: unknown) { out.json = b as Record<string, unknown>; },
      write(chunk: Uint8Array) { out.chunks.push(dec.decode(chunk)); return true; },
      flushHeaders() {},
      end() {},
    };
    await handler({ method: "POST", body, headers: { "x-forwarded-for": `10.8.0.${ipN}`, authorization: `Bearer chat-${ipN}` } }, res);
    return { status: out.status, headers: out.headers, json: out.json, lines: out.chunks.join("").split("\n").filter(Boolean).map((l) => JSON.parse(l)) };
  }
  const sse = (pieces: string[]) => {
    const enc = new TextEncoder();
    let i = 0;
    return new Response(new ReadableStream<Uint8Array>({
      pull(c) { if (i < pieces.length) c.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: pieces[i++] } }] })}\n\n`)); else { c.enqueue(enc.encode("data: [DONE]\n\n")); c.close(); } },
    }), { status: 200, headers: { "content-type": "text/event-stream" } });
  };

  it("sends the answer as NDJSON pieces, then the cleaned reply and the plan", async () => {
    llm = () => sse(["سلام! ", "**Apple** ", "یعنی سیب."]);
    const r = await callStream(ask("Apple یعنی چه؟", { stream: true }));
    expect(r.status).toBe(200);
    expect(r.headers["content-type"]).toContain("application/x-ndjson");
    expect(r.lines.slice(0, 3)).toEqual([{ t: "سلام! " }, { t: "**Apple** " }, { t: "یعنی سیب." }]);
    expect(r.lines.at(-1)).toMatchObject({ done: true, reply: "سلام! **Apple** یعنی سیب." });
    const req = JSON.parse(sent.find((s) => s.url.includes("/chat/completions"))!.body);
    expect(req.stream).toBe(true);
  });
  it("a failure before the first piece keeps the plain JSON error", async () => {
    llm = () => json({ error: { type: "rate_limit_error" } }, 429);
    const r = await callStream(ask("hi", { stream: true }));
    expect(r.status).toBe(429);
    expect(r.json).toEqual({ error: "busy" });
  });
});
