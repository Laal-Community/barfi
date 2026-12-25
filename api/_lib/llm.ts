// Provider-agnostic chat layer for Barfi's server functions (the voice tutor first). One small interface, two
// providers today, picked by environment variables only (keys never leave the server):
//   * Gonka  (OpenAI-compatible /v1/chat/completions through a broker or your own Gonka gateway):
//            GONKA_API_KEY, GONKA_BASE_URL (the broker URL including /v1), GONKA_MODEL
//   * Gemini (Google AI Studio, the key the AI teacher already uses): GEMINI_API_KEY, GEMINI_MODEL (optional)
// TUTOR_LLM_PROVIDER = "gonka" | "gemini" forces one; unset = Gonka when it is fully configured, else Gemini.
// A new provider only has to implement LlmProvider (one chat() call); the tutor never knows which one answered.
// Gonka has no speech or realtime audio API, so speech stays on the device (see src/tutor/).

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export interface LlmMessage { role: "user" | "assistant"; content: string }
export interface LlmRequest {
  system: string;
  messages: LlmMessage[];
  /** Ask for one JSON object back (providers that support a JSON mode use it; the prompt says so too). */
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  /** Abort after this many ms (default 25 s; Vercel's Hobby limit is 60 s per function call). */
  timeoutMs?: number;
}
export interface LlmResult { text: string; provider: string; model: string }

export class LlmError extends Error {
  constructor(public kind: "rate-limited" | "upstream" | "empty" | "timeout" | "not-configured", message: string, public detail = "") { super(message); }
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  chat(req: LlmRequest, f?: Fetch): Promise<LlmResult>;
}

const DEFAULT_TIMEOUT = 25_000;

async function timed(f: Fetch, url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), ms);
  try { return await f(url, { ...init, signal: ctl.signal }); }
  catch (e) { if (ctl.signal.aborted) throw new LlmError("timeout", "LLM request timed out"); throw new LlmError("upstream", e instanceof Error ? e.message : String(e)); }
  finally { clearTimeout(id); }
}

/** Reasoning models served through Gonka may put their thinking in <think>…</think>; the learner never sees it. */
export const stripThinking = (s: string) => s.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^[\s\S]*?<\/think>/i, "").trim();

/** The URL for an OpenAI-compatible chat call from a base URL ("https://broker/v1" or "…/v1/"). */
export function chatCompletionsUrl(base: string): string {
  const b = base.trim().replace(/\/+$/, "");
  return /\/chat\/completions$/.test(b) ? b : `${b}/chat/completions`;
}

export class GonkaProvider implements LlmProvider {
  readonly name = "gonka";
  constructor(private key: string, private base: string, readonly model: string) {}
  async chat(req: LlmRequest, f: Fetch = fetch): Promise<LlmResult> {
    const body: Record<string, unknown> = {
      model: this.model,
      messages: [{ role: "system", content: req.system }, ...req.messages],
      temperature: req.temperature ?? 0.7,
      max_tokens: req.maxTokens ?? 700,
      stream: false,
    };
    // Not every model behind a broker supports response_format; the prompt asks for JSON anyway, so it is left out.
    const r = await timed(f, chatCompletionsUrl(this.base), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.key}` },
      body: JSON.stringify(body),
    }, req.timeoutMs ?? DEFAULT_TIMEOUT);
    if (r.status === 429) throw new LlmError("rate-limited", "Gonka rate limit");
    if (!r.ok) throw new LlmError("upstream", `Gonka HTTP ${r.status}`, (await r.text().catch(() => "")).slice(0, 300));
    const data = (await r.json()) as { choices?: { message?: { content?: string | null } }[] };
    const text = stripThinking(data.choices?.[0]?.message?.content ?? "");
    if (!text) throw new LlmError("empty", "Gonka answered with no text");
    return { text, provider: this.name, model: this.model };
  }
}

export class GeminiProvider implements LlmProvider {
  readonly name = "gemini";
  constructor(private key: string, readonly model: string) {}
  async chat(req: LlmRequest, f: Fetch = fetch): Promise<LlmResult> {
    // Gemini wants the conversation to start with the user and calls the assistant "model".
    const msgs = [...req.messages];
    while (msgs.length && msgs[0].role === "assistant") msgs.shift();
    if (!msgs.length) msgs.push({ role: "user", content: "(start)" });
    const r = await timed(f, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": this.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: {
          temperature: req.temperature ?? 0.7, maxOutputTokens: req.maxTokens ?? 700, thinkingConfig: { thinkingBudget: 0 },
          ...(req.json ? { responseMimeType: "application/json" } : {}),
        },
        safetySettings: ["HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT"]
          .map((category) => ({ category, threshold: "BLOCK_MEDIUM_AND_ABOVE" })),
      }),
    }, req.timeoutMs ?? DEFAULT_TIMEOUT);
    if (r.status === 429) throw new LlmError("rate-limited", "Gemini rate limit");
    if (!r.ok) throw new LlmError("upstream", `Gemini HTTP ${r.status}`, (await r.text().catch(() => "")).slice(0, 300));
    const data = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
    if (!text) throw new LlmError("empty", "Gemini answered with no text");
    return { text, provider: this.name, model: this.model };
  }
}

/** The provider the environment configures, or null when none is (the tutor then says it is not set up). */
export function providerFromEnv(env: Env = process.env): LlmProvider | null {
  const want = (env.TUTOR_LLM_PROVIDER ?? "").trim().toLowerCase();
  const gKey = (env.GONKA_API_KEY ?? "").trim(), gBase = (env.GONKA_BASE_URL ?? "").trim(), gModel = (env.GONKA_MODEL ?? "").trim();
  const gonka = gKey && gBase && gModel ? new GonkaProvider(gKey, gBase, gModel) : null;
  const gemKey = (env.GEMINI_API_KEY ?? "").trim();
  const gemini = gemKey ? new GeminiProvider(gemKey, (env.TUTOR_GEMINI_MODEL || env.GEMINI_MODEL || "gemini-2.5-flash").trim()) : null;
  if (want === "gonka") return gonka;
  if (want === "gemini") return gemini;
  return gonka ?? gemini;
}

/**
 * The first JSON object in a model's answer. Models sometimes wrap it in ```json fences or add a sentence around it;
 * this finds the outermost balanced {...}. Null when there is none.
 */
export function extractJson(text: string): unknown {
  const s = text.replace(/```(?:json)?/gi, "");
  const start = s.indexOf("{");
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === "\"") inStr = false; continue; }
    if (c === "\"") inStr = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) { try { return JSON.parse(s.slice(start, i + 1)); } catch { return null; } }
  }
  return null;
}
