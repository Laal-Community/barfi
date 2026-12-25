// Gonka through an OpenAI-compatible broker or your own Gonka gateway: POST {GONKA_BASE_URL}/chat/completions with
// Authorization: Bearer GONKA_API_KEY. Models served there are often reasoning models: their thinking arrives in
// message.reasoning_content (or inside <think> tags) and eats into max_tokens, so max_tokens is never below 600 and an
// answer cut off while still thinking is retried once with more room. 429 and 503/model_unavailable are reported as
// rate-limited / unavailable so the router can fall back to the other provider.
import { DEFAULT_TIMEOUT, LlmError, httpError, timedFetch, type Fetch, type LlmProvider, type LlmRequest, type LlmResult } from "./types.js";
import { stripThinking } from "./json.js";

export const GONKA_MIN_TOKENS = 600;
export const GONKA_MAX_TOKENS = 2400;
export const DEFAULT_GONKA_MODEL = "deepseek-ai/DeepSeek-V4-Flash-0731";

/** The URL for an OpenAI-compatible chat call from a base URL ("https://broker/v1" or "…/v1/"). */
export function chatCompletionsUrl(base: string): string {
  const b = base.trim().replace(/\/+$/, "");
  return /\/chat\/completions$/.test(b) ? b : `${b}/chat/completions`;
}

interface Choice { finish_reason?: string | null; message?: { content?: string | null; reasoning_content?: string | null; reasoning?: string | null } }

export class GonkaProvider implements LlmProvider {
  readonly name = "gonka";
  constructor(private key: string, private base: string, readonly model: string) {}

  async chat(req: LlmRequest, f: Fetch = fetch): Promise<LlmResult> {
    const t0 = Date.now();
    const budget = req.timeoutMs ?? DEFAULT_TIMEOUT;
    let maxTokens = Math.min(GONKA_MAX_TOKENS, Math.max(GONKA_MIN_TOKENS, req.maxTokens ?? 700));
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = budget - (Date.now() - t0);
      if (left < 1500) break;
      const r = await timedFetch(f, chatCompletionsUrl(this.base), {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${this.key}` },
        // response_format is not supported by every model behind a broker; the prompt asks for JSON instead.
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: "system", content: req.system }, ...req.messages],
          temperature: req.temperature ?? 0.7,
          max_tokens: maxTokens,
          stream: false,
        }),
      }, left, this.name);
      if (!r.ok) throw await httpError(r, this.name);
      const data = (await r.json().catch(() => null)) as { choices?: Choice[]; error?: { message?: string; type?: string } } | null;
      if (!data) throw new LlmError("upstream", "gonka answered with invalid JSON", "", this.name);
      if (data.error) {
        const d = JSON.stringify(data.error).slice(0, 300);
        throw new LlmError(/rate/i.test(d) ? "rate-limited" : /unavailable/i.test(d) ? "unavailable" : "upstream", "gonka error body", d, this.name);
      }
      const c = data.choices?.[0];
      const text = stripThinking(c?.message?.content ?? "");
      if (text) return { text, provider: this.name, model: this.model, ms: Date.now() - t0 };
      const stillThinking = !!(c?.message?.reasoning_content || c?.message?.reasoning) || c?.finish_reason === "length";
      if (!stillThinking || maxTokens >= GONKA_MAX_TOKENS) break;
      maxTokens = Math.min(GONKA_MAX_TOKENS, maxTokens * 2);
    }
    throw new LlmError("empty", "gonka answered with no text", "", this.name);
  }
}
