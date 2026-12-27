// Shared shapes of Barfi's server-side LLM layer. One small interface; providers (gonka.ts, gemini.ts) implement it and
// router.ts picks one (with fallback). The tutor never knows which provider answered. Keys never leave the server.

export type Fetch = typeof fetch;
export type Env = Record<string, string | undefined>;

export interface LlmMessage { role: "user" | "assistant"; content: string }
export interface LlmRequest {
  system: string;
  messages: LlmMessage[];
  /** Ask for one JSON object back (providers with a JSON mode use it; the prompt says so too). */
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  /** Abort after this many ms (default 20 s; Vercel Hobby allows 60 s per call and a turn may need a fallback). */
  timeoutMs?: number;
  /** Aborts the call from outside (the router cancels the slower of two raced providers). */
  signal?: AbortSignal;
  /**
   * Stream the answer: called with each new piece of visible text as it arrives (never reasoning). Providers that can
   * stream (OpenAI-compatible) ask for `stream: true`; the others call it once with the whole answer. The full text is
   * still returned by chat(). Once a piece has been sent, the router does not fall back to another provider.
   */
  onDelta?: (piece: string) => void;
}
export interface LlmResult { text: string; provider: string; model: string; ms: number }

/**
 * rate-limited: the provider said 429 (Gonka's free key allows only a few requests a minute for the whole key).
 * unavailable: the provider or model is down (503, model_unavailable, 5xx); another provider may answer.
 * timeout / upstream / empty: this call failed; another provider may answer.
 * quota: the free allowance is used up (402, or a per-day limit); the provider is skipped for a long while.
 * bad-request: our request was refused (400/401/403/404); another provider is tried, the error is logged.
 * aborted: cancelled from outside (the other raced provider answered first).
 */
export type LlmErrorKind = "rate-limited" | "quota" | "unavailable" | "upstream" | "empty" | "timeout" | "bad-request" | "not-configured" | "aborted";

export class LlmError extends Error {
  constructor(public kind: LlmErrorKind, message: string, public detail = "", public provider = "", public retryAfterMs = 0) { super(message); }
  /** True when part of the answer was already streamed to the learner (no fallback is possible then). */
  partial = false;
}

export interface LlmProvider {
  readonly name: string;
  /** Answers quickly (raced against a slow provider). */
  readonly fast?: boolean;
  readonly model: string;
  chat(req: LlmRequest, f?: Fetch): Promise<LlmResult>;
}

export const DEFAULT_TIMEOUT = 20_000;

/** fetch with a hard timeout, turning network failures into LlmError. */
export async function timedFetch(f: Fetch, url: string, init: RequestInit, ms: number, provider: string, outer?: AbortSignal): Promise<Response> {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), ms);
  const onOuter = () => ctl.abort();
  if (outer?.aborted) ctl.abort(); else outer?.addEventListener("abort", onOuter, { once: true });
  try { return await f(url, { ...init, signal: ctl.signal }); }
  catch (e) {
    if (outer?.aborted) throw new LlmError("aborted", `${provider} request cancelled`, "", provider);
    if (ctl.signal.aborted) throw new LlmError("timeout", `${provider} request timed out after ${ms} ms`, "", provider);
    throw new LlmError("unavailable", `${provider} network error: ${e instanceof Error ? e.message : String(e)}`, "", provider);
  } finally { clearTimeout(id); outer?.removeEventListener("abort", onOuter); }
}

/** Map a non-OK HTTP answer to an error kind (body text is kept for the admin error log, cut short). */
export async function httpError(r: Response, provider: string): Promise<LlmError> {
  const detail = (await r.text().catch(() => "")).slice(0, 400);
  const ra = Number(r.headers.get("retry-after"));
  const retryAfterMs = Number.isFinite(ra) && ra > 0 ? Math.min(24 * 3600, ra) * 1000 : 0;
  if (r.status === 402 || (r.status === 429 && /per day|daily|\bRPD\b|\bTPD\b|quota|insufficient|credit|exhausted|neuron/i.test(detail)))
    return new LlmError("quota", `${provider} HTTP ${r.status} quota used up`, detail, provider, retryAfterMs);
  if (r.status === 429 || /rate_limit/i.test(detail)) return new LlmError("rate-limited", `${provider} HTTP ${r.status} rate limited`, detail, provider, retryAfterMs);
  if (r.status === 503 || r.status >= 500 || /model_unavailable|overloaded|unavailable/i.test(detail))
    return new LlmError("unavailable", `${provider} HTTP ${r.status} unavailable`, detail, provider);
  return new LlmError("bad-request", `${provider} HTTP ${r.status}`, detail, provider);
}
