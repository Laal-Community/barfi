// Any OpenAI-compatible chat endpoint: POST {base}/chat/completions with Authorization: Bearer <key>. Used for Gonka
// (through a broker such as Proxy by Gonka.gg or GonkaBroker) and for Groq. Models behind these are often reasoning
// models: their thinking arrives in message.reasoning_content / message.reasoning (or inside <think> tags) and eats into
// max_tokens, so max_tokens never goes below `minTokens`, and an answer cut off while still thinking is retried once
// with more room. reasoning_effort is sent only when configured (not every model accepts it).
import { DEFAULT_TIMEOUT, LlmError, httpError, timedFetch, type Fetch, type LlmProvider, type LlmRequest, type LlmResult } from "./types.js";
import { stripThinking } from "./json.js";

/** The URL for an OpenAI-compatible chat call from a base URL ("https://broker/v1" or "…/v1/"). */
export function chatCompletionsUrl(base: string): string {
  const b = base.trim().replace(/\/+$/, "");
  return /\/chat\/completions$/.test(b) ? b : `${b}/chat/completions`;
}

export interface OpenAICompatOptions {
  minTokens?: number;
  maxTokensCap?: number;
  /** "low" | "medium" | "high", sent as reasoning_effort when set. */
  reasoningEffort?: string;
  /** Answers quickly (used to decide which provider to race against a slow one). */
  fast?: boolean;
  /** Extra top-level fields some providers understand (e.g. Cloudflare's options.rejectIfBusy). */
  extraBody?: Record<string, unknown>;
}

interface Choice { finish_reason?: string | null; message?: { content?: string | null; reasoning_content?: string | null; reasoning?: string | null } }

export class OpenAICompatProvider implements LlmProvider {
  readonly fast: boolean;
  constructor(readonly name: string, private key: string, private base: string, readonly model: string, private o: OpenAICompatOptions = {}) {
    this.fast = !!o.fast;
  }

  async chat(req: LlmRequest, f: Fetch = fetch): Promise<LlmResult> {
    const t0 = Date.now();
    const budget = req.timeoutMs ?? DEFAULT_TIMEOUT;
    const min = this.o.minTokens ?? 600, cap = this.o.maxTokensCap ?? 2400;
    let maxTokens = Math.min(cap, Math.max(min, req.maxTokens ?? 700));
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = budget - (Date.now() - t0);
      if (left < 1500) break;
      const body: Record<string, unknown> = {
        ...this.o.extraBody,
        model: this.model,
        messages: [{ role: "system", content: req.system }, ...req.messages],
        temperature: req.temperature ?? 0.7,
        max_tokens: maxTokens,
        stream: false,
      };
      if (this.o.reasoningEffort) body.reasoning_effort = this.o.reasoningEffort;
      // response_format is not supported by every model behind a broker; the prompt asks for JSON instead.
      const r = await timedFetch(f, chatCompletionsUrl(this.base), {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${this.key}` },
        body: JSON.stringify(body),
      }, left, this.name, req.signal);
      if (!r.ok) throw await httpError(r, this.name);
      const data = (await r.json().catch(() => null)) as { choices?: Choice[]; error?: unknown } | null;
      if (!data) throw new LlmError("upstream", `${this.name} answered with invalid JSON`, "", this.name);
      if (data.error) {
        const d = JSON.stringify(data.error).slice(0, 300);
        throw new LlmError(/rate/i.test(d) ? "rate-limited" : /unavailable/i.test(d) ? "unavailable" : "upstream", `${this.name} error body`, d, this.name);
      }
      const c = data.choices?.[0];
      const text = stripThinking(c?.message?.content ?? "");
      if (text) return { text, provider: this.name, model: this.model, ms: Date.now() - t0 };
      const stillThinking = !!(c?.message?.reasoning_content || c?.message?.reasoning) || c?.finish_reason === "length";
      if (!stillThinking || maxTokens >= cap) break;
      maxTokens = Math.min(cap, maxTokens * 2);
    }
    throw new LlmError("empty", `${this.name} answered with no text`, "", this.name);
  }
}
