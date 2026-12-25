// The LLM layer with fetch mocked: Gonka (OpenAI-compatible, reasoning models), Gemini, and the fallback router.
import { describe, expect, it, vi } from "vitest";
import { Budget, CloudflareProvider, FallbackProvider, GeminiProvider, GonkaProvider, GroqProvider, LlmError, chainFromEnv, chatCompletionsUrl, extractJson, orderFromEnv, providerFromEnv, stripThinking, transcribe, untilNextUtcDay, type LlmProvider } from "./index";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const req = { system: "sys", messages: [{ role: "user" as const, content: "hi" }], json: true };
const gonkaOk = (content: string | null, extra: Record<string, unknown> = {}) => json({ choices: [{ finish_reason: "stop", message: { content, ...extra } }] });

describe("helpers", () => {
  it("builds the chat completions URL from a base", () => {
    expect(chatCompletionsUrl("https://proxy.gonkabroker.com/v1/")).toBe("https://proxy.gonkabroker.com/v1/chat/completions");
    expect(chatCompletionsUrl("https://x/v1/chat/completions")).toBe("https://x/v1/chat/completions");
  });
  it("strips reasoning and finds the JSON object", () => {
    expect(stripThinking("<think>hmm {x}</think>Hello")).toBe("Hello");
    expect(stripThinking("unclosed thinking</think> ok")).toBe("ok");
    expect(extractJson('Sure! ```json\n{"say":"Hi {there}","n":1}\n``` done')).toEqual({ say: "Hi {there}", n: 1 });
    expect(extractJson("<think>{\"say\":\"no\"}</think>{\"say\":\"yes\"}")).toEqual({ say: "yes" });
    expect(extractJson("{bad} then {\"ok\":true}")).toEqual({ ok: true });
    expect(extractJson("no json")).toBeNull();
  });
});

describe("GonkaProvider", () => {
  it("sends an OpenAI-compatible request with Bearer auth and at least 600 max_tokens", async () => {
    const f = vi.fn(async (_u: string, _i?: RequestInit) => gonkaOk('{"say":"Hello"}'));
    const r = await new GonkaProvider("k", "https://proxy.gonkabroker.com/v1", "deepseek-ai/DeepSeek-V4-Flash-0731").chat({ ...req, maxTokens: 200 }, f as unknown as typeof fetch);
    expect(r).toMatchObject({ text: '{"say":"Hello"}', provider: "gonka" });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://proxy.gonkabroker.com/v1/chat/completions");
    expect((init!.headers as Record<string, string>).authorization).toBe("Bearer k");
    const body = JSON.parse(String(init!.body));
    expect(body.max_tokens).toBe(600);
    expect(body.messages[0]).toEqual({ role: "system", content: "sys" });
    expect(body.stream).toBe(false);
  });
  it("retries with more room when a reasoning model used all tokens thinking", async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(json({ choices: [{ finish_reason: "length", message: { content: null, reasoning_content: "long thoughts" } }] }))
      .mockResolvedValueOnce(gonkaOk("<think>more</think>{\"say\":\"Hi\"}"));
    const r = await new GonkaProvider("k", "https://b/v1", "m").chat(req, f as unknown as typeof fetch);
    expect(r.text).toBe('{"say":"Hi"}');
    expect(JSON.parse(String(f.mock.calls[1][1].body)).max_tokens).toBe(1400);
  });
  it("maps 429 to rate-limited and 503 model_unavailable to unavailable", async () => {
    const p = new GonkaProvider("k", "https://b/v1", "m");
    await expect(p.chat(req, (async () => json({ error: { type: "rate_limit_error" } }, 429)) as unknown as typeof fetch)).rejects.toMatchObject({ kind: "rate-limited" });
    await expect(p.chat(req, (async () => json({ error: { code: "model_unavailable" } }, 503)) as unknown as typeof fetch)).rejects.toMatchObject({ kind: "unavailable" });
    await expect(p.chat(req, (async () => json({ error: "nope" }, 401)) as unknown as typeof fetch)).rejects.toMatchObject({ kind: "bad-request" });
  });
  it("times out", async () => {
    const hang = ((_u: string, i?: RequestInit) => new Promise((_, rej) => i?.signal?.addEventListener("abort", () => rej(new Error("aborted"))))) as unknown as typeof fetch;
    await expect(new GonkaProvider("k", "https://b/v1", "m").chat({ ...req, timeoutMs: 1600 }, hang)).rejects.toMatchObject({ kind: "timeout" });
  });
  it("reports an empty answer", async () => {
    await expect(new GonkaProvider("k", "https://b/v1", "m").chat(req, (async () => gonkaOk("")) as unknown as typeof fetch)).rejects.toMatchObject({ kind: "empty" });
  });
});

describe("GeminiProvider", () => {
  it("uses JSON mode, no thinking, starts with the user, and ignores thought parts", async () => {
    const f = vi.fn(async (_u: string, _i?: RequestInit) => json({ candidates: [{ content: { parts: [{ text: "hidden", thought: true }, { text: '{"say":"Hi"}' }] } }] }));
    const r = await new GeminiProvider("g", "gemini-2.5-flash").chat({ system: "s", messages: [{ role: "assistant", content: "x" }, { role: "user", content: "y" }], json: true }, f as unknown as typeof fetch);
    expect(r.text).toBe('{"say":"Hi"}');
    const body = JSON.parse(String(f.mock.calls[0][1]!.body));
    expect(body.generationConfig).toMatchObject({ responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } });
    expect(body.contents).toEqual([{ role: "user", parts: [{ text: "y" }] }]);
    expect((f.mock.calls[0][1]!.headers as Record<string, string>)["x-goog-api-key"]).toBe("g");
  });
});

const fake = (name: string, impl: (signal?: AbortSignal) => Promise<string>, fast = false): LlmProvider & { calls: number } => {
  const p = { name, fast, model: `${name}-m`, calls: 0, async chat(r: { signal?: AbortSignal }) { p.calls++; const t0 = Date.now(); return { text: await impl(r.signal), provider: name, model: `${name}-m`, ms: Date.now() - t0 }; } };
  return p as unknown as LlmProvider & { calls: number };
};
const later = (ms: number, v: string) => (signal?: AbortSignal) => new Promise<string>((res, rej) => { const t = setTimeout(() => res(v), ms); signal?.addEventListener("abort", () => { clearTimeout(t); rej(new LlmError("aborted", "x")); }); });

describe("FallbackProvider", () => {
  it("falls back to the second provider on 429/503 and cools the first down", async () => {
    let t = 0;
    const a = fake("gonka", async () => { throw new LlmError("rate-limited", "429"); });
    const b = fake("gemini", async () => "ok");
    const r = new FallbackProvider([a, b], { coolMs: 20_000, now: () => t });
    expect((await r.chat(req)).provider).toBe("gemini");
    t = 5000;
    await r.chat(req);
    expect(a.calls).toBe(1); // cooling down: skipped
    t = 30_000;
    await r.chat(req);
    expect(a.calls).toBe(2);
  });
  it("skips a provider whose per-minute budget is spent (Gonka's free key: whole-key RPM)", async () => {
    const a = fake("gonka", async () => "a"), b = fake("gemini", async () => "b");
    const r = new FallbackProvider([a, b], new Map([["gonka", new Budget(2)]]));
    const got = [await r.chat(req), await r.chat(req), await r.chat(req)].map((x) => x.text);
    expect(got).toEqual(["a", "a", "b"]);
  });
  it("throws the last error when every provider fails", async () => {
    const a = fake("gonka", async () => { throw new LlmError("unavailable", "503"); });
    const b = fake("gemini", async () => { throw new LlmError("timeout", "slow"); });
    await expect(new FallbackProvider([a, b]).chat(req)).rejects.toMatchObject({ kind: "timeout" });
  });
  it("the last provider is always tried even when cooling down", async () => {
    const a = fake("gonka", async () => { throw new LlmError("rate-limited", "429"); });
    const r = new FallbackProvider([a]);
    await expect(r.chat(req)).rejects.toMatchObject({ kind: "rate-limited" });
    await expect(r.chat(req)).rejects.toMatchObject({ kind: "rate-limited" });
    expect(a.calls).toBe(2);
  });
});

describe("FallbackProvider: limits, quotas, racing, ordering", () => {
  it("a used-up daily quota (402 / per day) cools the provider until the next UTC day", async () => {
    let t = Date.UTC(2026, 11, 25, 20, 0, 0);
    const a = fake("groq", async () => { throw new LlmError("quota", "402", "", "groq"); });
    const b = fake("gonkagg", async () => "ok");
    const r = new FallbackProvider([a, b], { now: () => t });
    await r.chat(req);
    t = Date.UTC(2026, 11, 25, 23, 59, 0); await r.chat(req);
    expect(a.calls).toBe(1);
    t = Date.UTC(2026, 11, 26, 0, 0, 1); await r.chat(req);
    expect(a.calls).toBe(2);
    expect(untilNextUtcDay(Date.UTC(2026, 11, 25, 23, 0, 0))).toBe(3600_000);
  });
  it("respects Retry-After on a 429", async () => {
    let t = 0;
    const a = fake("groq", async () => { throw new LlmError("rate-limited", "429", "", "groq", 90_000); });
    const r = new FallbackProvider([a, fake("gemini", async () => "ok")], { coolMs: 1000, now: () => t });
    await r.chat(req); t = 60_000; await r.chat(req);
    expect(a.calls).toBe(1);
    expect(r.status().cooling.groq).toBe(30_000);
  });
  it("races a fast provider against a slow one after hedgeMs and cancels the loser", async () => {
    let aborted = false;
    const slow = fake("gonkagg", (sig) => { sig?.addEventListener("abort", () => { aborted = true; }); return later(2000, "slow")(sig); });
    const quick = fake("gemini", later(10, "quick"), true);
    const r = new FallbackProvider([slow, quick], { hedgeMs: 50 });
    const out = await r.chat({ ...req, timeoutMs: 10_000 });
    expect(out.text).toBe("quick");
    expect(aborted).toBe(true);
  });
  it("auto order puts the provider with the lower median latency first", async () => {
    const a = fake("gonkagg", later(40, "a")), b = fake("gonkabroker", later(1, "b"));
    const r = new FallbackProvider([a, b], { autoOrder: true });
    // gather samples: b only gets calls when a is skipped
    for (let i = 0; i < 3; i++) await r.chat(req);
    const rb = new FallbackProvider([b, a], { autoOrder: true });
    for (let i = 0; i < 3; i++) await rb.chat(req);
    expect(r.order()[0].name).toBe("gonkagg"); // b has no samples in r yet
    (r as unknown as { latency: Map<string, number[]> }).latency.set("gonkabroker", [1, 1, 1]);
    expect(r.order().map((p) => p.name)).toEqual(["gonkabroker", "gonkagg"]);
  });
});

describe("Groq, Cloudflare", () => {
  it("Groq gpt-oss sends reasoning_effort low", async () => {
    const f = vi.fn(async (_u: string, _i?: RequestInit) => gonkaOk("{}"));
    await new GroqProvider("k", "openai/gpt-oss-20b").chat(req, f as unknown as typeof fetch);
    expect(f.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(JSON.parse(String(f.mock.calls[0][1]!.body))).toMatchObject({ reasoning_effort: "low", model: "openai/gpt-oss-20b" });
    const g = vi.fn(async (_u: string, _i?: RequestInit) => gonkaOk("{}"));
    await new GroqProvider("k", "qwen/qwen3.8-27b").chat(req, g as unknown as typeof fetch);
    expect(JSON.parse(String(g.mock.calls[0][1]!.body)).reasoning_effort).toBeUndefined();
  });
  it("Groq's per-day 429 is a quota", async () => {
    const f = (async () => json({ error: { message: "Rate limit reached for model on requests per day (RPD): Limit 100" } }, 429)) as unknown as typeof fetch;
    await expect(new GroqProvider("k", "openai/gpt-oss-20b").chat(req, f)).rejects.toMatchObject({ kind: "quota" });
  });
  it("Cloudflare uses the account's OpenAI-compatible endpoint and fails fast when busy", async () => {
    const f = vi.fn(async (_u: string, _i?: RequestInit) => gonkaOk("{}"));
    await new CloudflareProvider("t", "acc123").chat(req, f as unknown as typeof fetch);
    expect(f.mock.calls[0][0]).toBe("https://api.cloudflare.com/client/v4/accounts/acc123/ai/v1/chat/completions");
    expect(JSON.parse(String(f.mock.calls[0][1]!.body))).toMatchObject({ model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", options: { rejectIfBusy: true } });
  });
  it("Whisper transcription sends multipart and estimates confidence", async () => {
    const f = vi.fn(async (_u: string, _i?: RequestInit) => json({ text: " I went to the bazaar. ", language: "english", duration: 2.1, segments: [{ avg_logprob: -0.1 }, { avg_logprob: -0.3 }] }));
    const t = await transcribe(new Uint8Array([1, 2, 3]), "audio/webm;codecs=opus", { key: "k", language: "en" }, f as unknown as typeof fetch);
    expect(t.text).toBe("I went to the bazaar.");
    expect(t.confidence).toBeCloseTo(Math.exp(-0.2), 3);
    const body = f.mock.calls[0][1]!.body as FormData;
    expect(body.get("model")).toBe("whisper-large-v3-turbo");
    expect(body.get("language")).toBe("en");
    expect(f.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/audio/transcriptions");
  });
});

describe("providerFromEnv", () => {
  const both = { GONKA_API_KEY: "k", GONKA_BASE_URL: "https://b/v1", GEMINI_API_KEY: "g" };
  const all = { ...both, GROQ_API_KEY: "q", CF_API_TOKEN: "c", CF_ACCOUNT_ID: "a", GONKA2_API_KEY: "k2", GONKA2_BASE_URL: "https://proxy.gonkabroker.com/v1" };
  it("is null without keys", () => expect(providerFromEnv({})).toBeNull());
  it("fastest first: groq, cloudflare, gonkagg, gonkabroker, gemini", () => {
    expect(chainFromEnv(all).map((p) => p.name)).toEqual(["groq", "cloudflare", "gonkagg", "gonkabroker", "gemini"]);
    expect(chainFromEnv(both).map((p) => `${p.name}:${p.model}`)).toEqual(["gonkagg:deepseek-ai/DeepSeek-V4-Flash-0731", "gemini:gemini-2.5-flash"]);
  });
  it("TUTOR_PROVIDERS sets the order (old names accepted); TUTOR_PROVIDER moves one to the front", () => {
    expect(orderFromEnv({ TUTOR_PROVIDERS: "gonka, groq ,bogus,gemini" })).toEqual(["gonkagg", "groq", "gemini"]);
    expect(chainFromEnv({ ...all, TUTOR_PROVIDER: "gemini" }).map((p) => p.name)[0]).toBe("gemini");
    expect(chainFromEnv({ ...both, TUTOR_LLM_PROVIDER: "gemini", GEMINI_MODEL: "gemini-x" })[0].model).toBe("gemini-x");
  });
  it("Gonka needs both key and base URL", () => {
    expect(chainFromEnv({ GONKA_API_KEY: "k", GEMINI_API_KEY: "g" }).map((p) => p.name)).toEqual(["gemini"]);
  });
  it("is cached per configuration so budgets persist", () => {
    expect(providerFromEnv(both)).toBe(providerFromEnv({ ...both }));
  });
});
