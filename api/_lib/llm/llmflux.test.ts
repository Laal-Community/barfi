// LLMFlux provider, its $50 spend guard, streaming (SSE) and the router's streaming fallback, with fetch mocked.
import { describe, expect, it, vi } from "vitest";
import { FallbackProvider, LlmError, LlmfluxGuard, LlmfluxProvider, OpenAICompatProvider, chainFromEnv, orderFromEnv, type LlmProvider, type LlmRequest } from "./index";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const usage = (credits: number) => json({ credits_remaining: credits, tokens_per_credit: 1_000_000 });
const ok = (content: string) => json({ choices: [{ finish_reason: "stop", message: { content } }] });
const sse = (pieces: string[], { cutAfter }: { cutAfter?: number } = {}) => {
  const enc = new TextEncoder();
  let i = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(ctl) {
      if (cutAfter !== undefined && i > cutAfter) { ctl.error(new Error("socket hang up")); return; }
      if (i < pieces.length) { ctl.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: pieces[i++] } }] })}\n\n`)); return; }
      ctl.enqueue(enc.encode("data: [DONE]\n\n")); ctl.close();
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
};
const req: LlmRequest = { system: "sys", messages: [{ role: "user", content: "سلام" }] };
/** fetch that answers the /usage balance check and the chat call separately. */
const fake = (credits: number | (() => Response), chat: () => Response) => vi.fn(async (url: string) => (String(url).endsWith("/usage") ? (typeof credits === "number" ? usage(credits) : credits()) : chat()));

describe("LlmfluxProvider", () => {
  it("answers through the OpenAI-compatible endpoint with the key only in the Authorization header", async () => {
    const f = fake(400, () => ok("جواب"));
    const r = await new LlmfluxProvider("secret", "sensenova-6.8-flash").chat(req, f as unknown as typeof fetch);
    expect(r).toMatchObject({ text: "جواب", provider: "llmflux", model: "sensenova-6.8-flash" });
    const chatCall = f.mock.calls.find(([u]) => String(u).endsWith("/chat/completions"))!;
    expect(chatCall[0]).toBe("https://api.llmflux.dev/v1/chat/completions");
    const init = chatCall[1 as never] as unknown as RequestInit;
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer secret");
    expect(String(init.body)).not.toContain("secret");
  });

  it("streams: visible pieces arrive as they come, the whole answer is returned", async () => {
    const pieces: string[] = [];
    const f = fake(400, () => sse(["حلقه ", "for ", "تکرار می‌کند."]));
    const r = await new LlmfluxProvider("k").chat({ ...req, onDelta: (p) => pieces.push(p) }, f as unknown as typeof fetch);
    expect(pieces).toEqual(["حلقه ", "for ", "تکرار می‌کند."]);
    expect(r.text).toBe("حلقه for تکرار می‌کند.");
    const body = JSON.parse(String((f.mock.calls.find(([u]) => String(u).endsWith("/chat/completions"))![1 as never] as unknown as RequestInit).body));
    expect(body.stream).toBe(true);
  });

  it("never streams a model's hidden <think> block", async () => {
    const pieces: string[] = [];
    await new OpenAICompatProvider("x", "k", "https://b/v1", "m").chat({ ...req, onDelta: (p) => pieces.push(p) },
      (async () => sse(["<think>", "secret plan", "</think>", "Hello", " there"])) as unknown as typeof fetch);
    expect(pieces.join("")).toBe("Hello there");
  });

  it("a stream cut after some text is marked partial", async () => {
    const p = new OpenAICompatProvider("x", "k", "https://b/v1", "m");
    await expect(p.chat({ ...req, onDelta: () => {} }, (async () => sse(["Hi", " there"], { cutAfter: 1 })) as unknown as typeof fetch)).rejects.toMatchObject({ kind: "upstream", partial: true });
  });

  it("maps the free plan's 429 to rate-limited", async () => {
    const f = fake(400, () => json({ error: { message: "Too many requests — over the rate limit.", type: "rate_limit_error", code: "rate_limit_exceeded" } }, 429));
    await expect(new LlmfluxProvider("k").chat(req, f as unknown as typeof fetch)).rejects.toMatchObject({ kind: "rate-limited" });
  });
});

describe("LlmfluxGuard ($50 floor)", () => {
  const url = "https://api.llmflux.dev/v1/usage";
  it("allows calls while the balance stays above $50", async () => {
    const g = new LlmfluxGuard(url, "k");
    expect(await g.check((async () => usage(51)) as unknown as typeof fetch)).toBeNull();
    expect(g.estimate()).toBeCloseTo(50.99);
  });
  it("stops before the balance would drop below $50", async () => {
    const g = new LlmfluxGuard(url, "k");
    const e = await g.check((async () => usage(50.005)) as unknown as typeof fetch);
    expect(e).toBeInstanceOf(LlmError);
    expect(e).toMatchObject({ kind: "quota", provider: "llmflux" });
  });
  it("counts calls made since the last reading, so a burst cannot run past the floor", async () => {
    let t = 0;
    const g = new LlmfluxGuard(url, "k", { estCostPerCall: 1, freshMs: 60_000, now: () => t });
    const f = vi.fn(async () => usage(53));
    const results = [];
    for (let i = 0; i < 5; i++) { results.push(await g.check(f as unknown as typeof fetch)); t += 1000; }
    expect(results.map((r) => r === null)).toEqual([true, true, true, false, false]); // 53 → 52 → 51 → 50, then 50 - 1 < 50
    expect(f).toHaveBeenCalledTimes(1); // the reading is reused while fresh
  });
  it("refreshes a fresh-enough reading in the background and uses the new balance", async () => {
    let t = 0;
    const g = new LlmfluxGuard(url, "k", { freshMs: 60_000, now: () => t });
    let credits = 300;
    const f = vi.fn(async () => usage(credits));
    await g.check(f as unknown as typeof fetch);
    credits = 49; t = 61_000;
    expect(await g.check(f as unknown as typeof fetch)).toBeNull(); // decided on the old reading, refresh started
    await new Promise((r) => setTimeout(r, 0));
    expect(await g.check(f as unknown as typeof fetch)).toMatchObject({ kind: "quota" });
  });
  it("with no readable balance, allows only a small cautious number of calls a day", async () => {
    const g = new LlmfluxGuard(url, "k", { unknownPerDay: 2 });
    const down = (async () => json({ error: "down" }, 503)) as unknown as typeof fetch;
    expect(await g.check(down)).toBeNull();
    expect(await g.check(down)).toBeNull();
    expect(await g.check(down)).toMatchObject({ kind: "quota" });
  });
  it("has a hard daily cap per instance", async () => {
    const g = new LlmfluxGuard(url, "k", { maxPerDay: 1 });
    const f = (async () => usage(500)) as unknown as typeof fetch;
    expect(await g.check(f)).toBeNull();
    expect(await g.check(f)).toMatchObject({ kind: "quota" });
  });
  it("the provider skips the call (no chat request) when the guard says no", async () => {
    const f = fake(49, () => ok("never"));
    await expect(new LlmfluxProvider("k").chat(req, f as unknown as typeof fetch)).rejects.toMatchObject({ kind: "quota" });
    expect(f.mock.calls.some(([u]) => String(u).endsWith("/chat/completions"))).toBe(false);
  });
});

const named = (name: string, impl: LlmProvider["chat"]): LlmProvider => ({ name, model: `${name}-m`, chat: impl });

describe("router with LLMFlux", () => {
  it("default order: Groq first (fastest, tiny free quota), then LLMFlux, then the free fallbacks", () => {
    const env = { GROQ_API_KEY: "g", LLMFLUX_API_KEY: "l", CF_API_TOKEN: "c", CF_ACCOUNT_ID: "a", GEMINI_API_KEY: "m" };
    expect(chainFromEnv(env).map((p) => p.name)).toEqual(["groq", "llmflux", "cloudflare", "gemini"]);
    expect(chainFromEnv(env).find((p) => p.name === "llmflux")?.model).toBe("sensenova-6.8-flash");
    expect(orderFromEnv({ TUTOR_PROVIDER: "llmflux" })[0]).toBe("llmflux");
    expect(chainFromEnv({ ...env, LLMFLUX_MODEL: "grok-4.6" }).find((p) => p.name === "llmflux")?.model).toBe("grok-4.6");
  });

  it("falls back when LLMFlux is rate limited or below the floor, and cools it down", async () => {
    const flux = vi.fn(async () => { throw new LlmError("rate-limited", "429", "", "llmflux", 0); });
    const gem = vi.fn(async () => ({ text: "ok", provider: "gemini", model: "g", ms: 1 }));
    const r = new FallbackProvider([named("llmflux", flux), named("gemini", gem)]);
    expect((await r.chat(req)).provider).toBe("gemini");
    expect(r.status().cooling.llmflux).toBeGreaterThan(0);
    await r.chat(req);
    expect(flux).toHaveBeenCalledTimes(1); // skipped while cooling
  });

  it("streams the answering provider's text; falls back only before the first piece", async () => {
    const pieces: string[] = [];
    const failsEarly = named("llmflux", async () => { throw new LlmError("unavailable", "502", "", "llmflux"); });
    const streams = named("gemini", async (q) => { q.onDelta?.("سلام "); q.onDelta?.("دوست"); return { text: "سلام دوست", provider: "gemini", model: "g", ms: 1 }; });
    const r = await new FallbackProvider([failsEarly, streams]).chat({ ...req, onDelta: (p) => pieces.push(p) });
    expect(r.text).toBe("سلام دوست");
    expect(pieces).toEqual(["سلام ", "دوست"]);
  });

  it("does not start a second answer after part of the first was streamed", async () => {
    const pieces: string[] = [];
    const cut = named("llmflux", async (q) => { q.onDelta?.("Half "); const e = new LlmError("upstream", "cut", "", "llmflux"); throw e; });
    const next = vi.fn(async () => ({ text: "Other", provider: "gemini", model: "g", ms: 1 }));
    await expect(new FallbackProvider([cut, named("gemini", next)]).chat({ ...req, onDelta: (p) => pieces.push(p) })).rejects.toMatchObject({ partial: true });
    expect(next).not.toHaveBeenCalled();
    expect(pieces).toEqual(["Half "]);
  });

  it("a provider that cannot stream hands over its whole answer as one piece", async () => {
    const pieces: string[] = [];
    await new FallbackProvider([named("gemini", async () => ({ text: "Whole", provider: "gemini", model: "g", ms: 1 }))]).chat({ ...req, onDelta: (p) => pieces.push(p) });
    expect(pieces).toEqual(["Whole"]);
  });
});
