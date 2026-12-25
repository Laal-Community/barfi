// The LLM layer with fetch mocked: Gonka (OpenAI-compatible, reasoning models), Gemini, and the fallback router.
import { describe, expect, it, vi } from "vitest";
import { Budget, FallbackProvider, GeminiProvider, GonkaProvider, LlmError, chainFromEnv, chatCompletionsUrl, extractJson, providerFromEnv, stripThinking, type LlmProvider } from "./index";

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

const fake = (name: string, impl: () => Promise<string>): LlmProvider & { calls: number } => {
  const p = { name, model: `${name}-m`, calls: 0, async chat() { p.calls++; return { text: await impl(), provider: name, model: `${name}-m`, ms: 1 }; } };
  return p;
};

describe("FallbackProvider", () => {
  it("falls back to the second provider on 429/503 and cools the first down", async () => {
    let t = 0;
    const a = fake("gonka", async () => { throw new LlmError("rate-limited", "429"); });
    const b = fake("gemini", async () => "ok");
    const r = new FallbackProvider([a, b], new Map(), 20_000, () => t);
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

describe("providerFromEnv", () => {
  const both = { GONKA_API_KEY: "k", GONKA_BASE_URL: "https://b/v1", GEMINI_API_KEY: "g" };
  it("is null without keys", () => expect(providerFromEnv({})).toBeNull());
  it("prefers Gonka, with Gemini as fallback, and the default Gonka model", () => {
    expect(chainFromEnv(both).map((p) => `${p.name}:${p.model}`)).toEqual(["gonka:deepseek-ai/DeepSeek-V4-Flash-0731", "gemini:gemini-2.5-flash"]);
  });
  it("TUTOR_PROVIDER chooses the primary (TUTOR_LLM_PROVIDER also works)", () => {
    expect(chainFromEnv({ ...both, TUTOR_PROVIDER: "gemini" }).map((p) => p.name)).toEqual(["gemini", "gonka"]);
    expect(chainFromEnv({ ...both, TUTOR_LLM_PROVIDER: "gemini", GEMINI_MODEL: "gemini-x" })[0].model).toBe("gemini-x");
  });
  it("Gonka needs both key and base URL", () => {
    expect(chainFromEnv({ GONKA_API_KEY: "k", GEMINI_API_KEY: "g" }).map((p) => p.name)).toEqual(["gemini"]);
  });
  it("is cached per configuration so budgets persist", () => {
    expect(providerFromEnv(both)).toBe(providerFromEnv({ ...both }));
  });
});
