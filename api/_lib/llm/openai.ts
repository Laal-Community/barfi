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
    const stream = !!req.onDelta;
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
        stream,
      };
      if (this.o.reasoningEffort) body.reasoning_effort = this.o.reasoningEffort;
      // response_format is not supported by every model behind a broker; the prompt asks for JSON instead.
      const r = await timedFetch(f, chatCompletionsUrl(this.base), {
        method: "POST",
        headers: { "content-type": "application/json", accept: stream ? "text/event-stream" : "application/json", authorization: `Bearer ${this.key}` },
        body: JSON.stringify(body),
      }, left, this.name, req.signal);
      if (!r.ok) throw await httpError(r, this.name);
      const isSse = (r.headers.get("content-type") ?? "").includes("text/event-stream");
      const c: Choice | undefined = stream && isSse ? await this.readStream(r, req.onDelta!, t0 + budget, req.signal) : await this.readJson(r);
      const raw = c?.message?.content ?? "";
      const text = stripThinking(raw);
      if (text) {
        // a provider that ignored stream:true answered in one piece: hand it over as one delta
        if (stream && !isSse) req.onDelta!(text);
        return { text, provider: this.name, model: this.model, ms: Date.now() - t0 };
      }
      const stillThinking = !!(c?.message?.reasoning_content || c?.message?.reasoning) || c?.finish_reason === "length";
      if (!stillThinking || maxTokens >= cap) break;
      maxTokens = Math.min(cap, maxTokens * 2);
    }
    throw new LlmError("empty", `${this.name} answered with no text`, "", this.name);
  }

  private async readJson(r: Response): Promise<Choice | undefined> {
    const data = (await r.json().catch(() => null)) as { choices?: Choice[]; error?: unknown } | null;
    if (!data) throw new LlmError("upstream", `${this.name} answered with invalid JSON`, "", this.name);
    if (data.error) {
      const d = JSON.stringify(data.error).slice(0, 300);
      throw new LlmError(/rate/i.test(d) ? "rate-limited" : /unavailable/i.test(d) ? "unavailable" : "upstream", `${this.name} error body`, d, this.name);
    }
    return data.choices?.[0];
  }

  /**
   * Reads an OpenAI-style SSE stream ("data: {...}" lines, "data: [DONE]"). Visible text goes to onDelta as it
   * arrives; a leading <think>…</think> block is held back (and never sent). Returns the assembled choice.
   */
  private async readStream(r: Response, onDelta: (piece: string) => void, deadline: number, outer?: AbortSignal): Promise<Choice> {
    const out: Choice = { finish_reason: null, message: { content: "", reasoning_content: "" } };
    const reader = r.body?.getReader();
    if (!reader) return out;
    const dec = new TextDecoder();
    let buf = "", raw = "", sent = 0, finished = false;
    const flush = () => {
      // send what is visible: nothing while an opening <think> is unclosed
      const t = raw.trimStart();
      let visible: string;
      if (/^<think>/i.test(t)) { const end = t.search(/<\/think>/i); if (end < 0) return; visible = t.slice(end + 8).replace(/^\s+/, ""); }
      else if ("<think>".startsWith(t.slice(0, 7).toLowerCase()) && t.length < 7) return; // could still become <think>
      else visible = raw;
      if (visible.length > sent) { const piece = visible.slice(sent); sent = visible.length; if (piece) onDelta(piece); }
    };
    // the fetch timeout ends when the headers arrive; the body gets the rest of the budget, and the router's cancel
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = new Promise<never>((_, rej) => {
      timer = setTimeout(() => rej(new LlmError("timeout", `${this.name} stream timed out`, "", this.name)), Math.max(0, deadline - Date.now()));
      if (outer?.aborted) rej(new LlmError("aborted", `${this.name} request cancelled`, "", this.name));
      outer?.addEventListener("abort", () => rej(new LlmError("aborted", `${this.name} request cancelled`, "", this.name)), { once: true });
    });
    stop.catch(() => {});
    try {
      for (;;) {
        const { done, value } = await Promise.race([reader.read(), stop]);
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
          if (!line.startsWith("data:")) continue;
          const d = line.slice(5).trim();
          if (d === "[DONE]") { finished = true; break; }
          let j: { choices?: { delta?: { content?: string | null; reasoning_content?: string | null; reasoning?: string | null }; finish_reason?: string | null }[]; error?: unknown } | null = null;
          try { j = JSON.parse(d); } catch { continue; }
          if (j?.error) {
            const det = JSON.stringify(j.error).slice(0, 300);
            const e = new LlmError(/rate/i.test(det) ? "rate-limited" : "upstream", `${this.name} stream error`, det, this.name);
            e.partial = sent > 0; throw e;
          }
          const ch = j?.choices?.[0];
          if (!ch) continue;
          if (ch.finish_reason) out.finish_reason = ch.finish_reason;
          const rc = ch.delta?.reasoning_content ?? ch.delta?.reasoning;
          if (rc) out.message!.reasoning_content += rc;
          if (ch.delta?.content) { raw += ch.delta.content; flush(); }
        }
        if (finished) { reader.cancel().catch(() => {}); break; }
      }
    } catch (e) {
      reader.cancel().catch(() => {});
      if (e instanceof LlmError) { if (e.kind !== "aborted") e.partial = e.partial || sent > 0; throw e; }
      const err = new LlmError("upstream", `${this.name} stream cut: ${e instanceof Error ? e.message : String(e)}`, "", this.name);
      err.partial = sent > 0; throw err;
    } finally { clearTimeout(timer); }
    // an answer that was only "<thi" etc.: send the rest now
    if (sent === 0 && raw && !/^\s*<think>/i.test(raw)) { const v = stripThinking(raw); if (v) { onDelta(v); sent = v.length; } }
    out.message!.content = raw;
    return out;
  }
}
