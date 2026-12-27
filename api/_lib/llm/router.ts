// The provider chain: the fastest provider goes first; when its limit is hit, the next one answers, within the same
// learner turn. Owner rule (2026-12-25): "the fastest APIs must go first; when one's limit is hit, the next must go".
//
// Default order (by measured speed; TUTOR_PROVIDERS overrides, e.g. "groq,llmflux,cloudflare,gonkagg,gonkabroker,gemini"):
//   groq         GROQ_API_KEY                         ~0.3 s; small free quota (10/min, 100/day)
//   llmflux      LLMFLUX_API_KEY                      paid student credits (llmflux.ts): first text in ~3-8 s, streamed;
//                                                     5 requests/min for the whole account, $50 balance floor kept
//   cloudflare   CF_API_TOKEN + CF_ACCOUNT_ID         Workers AI; 10,000 free neurons/day
//   gonkagg      GONKA_BASE_URL + GONKA_API_KEY       Gonka via Proxy by Gonka.gg (free tokens, per-model queue)
//   gonkabroker  GONKA2_BASE_URL + GONKA2_API_KEY     Gonka via GonkaBroker (~6 requests/min for the whole key)
//   gemini       GEMINI_API_KEY                       Google Gemini (the AI teacher's key)
// ("gonka" and "gonka2" are accepted as the older names.) TUTOR_PROVIDER moves one provider to the front.
// TUTOR_AUTO_ORDER=1 re-sorts providers that have answered at least 3 times by their rolling median latency.
//
// Cool-downs: 429 → COOL_MS or Retry-After; 402 / daily quota → until the next UTC day (or Retry-After if later);
// 5xx, model unavailable, timeout → COOL_MS. Per-instance budgets (GROQ_MAX_RPM/RPD, GONKA*_MAX_RPM, CF_MAX_RPD)
// skip a provider before it says 429. When the provider being tried is slow (TUTOR_HEDGE_MS, default 6 s) and a fast
// one comes later in the chain, that one is started too and the first good answer wins; the slower call is cancelled.
// State is per function instance (best effort); the providers' own 429s are the real limits.
// Streaming (req.onDelta): the text of the provider that answers is passed on as it arrives. Fallback works as above
// until the first piece has been sent; after that a failure is final (err.partial), and a raced provider that did
// not send first is ignored and cancelled. Providers that cannot stream hand over their whole answer as one piece.
import { LlmError, type Env, type Fetch, type LlmProvider, type LlmRequest, type LlmResult } from "./types.js";
import { DEFAULT_GONKA_MODEL, GonkaProvider } from "./gonka.js";
import { DEFAULT_GEMINI_MODEL, GeminiProvider } from "./gemini.js";
import { DEFAULT_GROQ_BASE, DEFAULT_GROQ_MODEL, GroqProvider } from "./groq.js";
import { CloudflareProvider, DEFAULT_CF_MODEL } from "./cloudflare.js";
import { DEFAULT_LLMFLUX_BASE, DEFAULT_LLMFLUX_MODEL, LlmfluxProvider } from "./llmflux.js";

export type ProviderName = "groq" | "llmflux" | "cloudflare" | "gonkagg" | "gonkabroker" | "gemini";
export const DEFAULT_ORDER: readonly ProviderName[] = ["groq", "llmflux", "cloudflare", "gonkagg", "gonkabroker", "gemini"];
const ALIASES: Record<string, ProviderName> = { gonka: "gonkagg", gonka2: "gonkabroker", cf: "cloudflare", workersai: "cloudflare", flux: "llmflux" };
const RETRYABLE = new Set(["rate-limited", "quota", "unavailable", "timeout", "upstream", "empty", "bad-request"]);
export const COOL_MS = 20_000;

/** Milliseconds from `now` until the next UTC midnight (daily free quotas reset then). */
export const untilNextUtcDay = (now: number) => { const d = new Date(now); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - now; };

/** Sliding-window request budget (in this instance). max ≤ 0 = unlimited. */
export class Budget {
  private hits: number[] = [];
  constructor(private max: number, private windowMs = 60_000) {}
  ok(now = Date.now()): boolean { this.hits = this.hits.filter((t) => now - t < this.windowMs); return this.max <= 0 || this.hits.length < this.max; }
  take(now = Date.now()): boolean { if (!this.ok(now)) return false; this.hits.push(now); return true; }
}

export interface RoutedProvider extends LlmProvider {
  readonly chain: readonly LlmProvider[];
  /** Current state for diagnostics (no secrets): order tried next, cool-downs, median latencies. */
  status?(): { order: string[]; cooling: Record<string, number>; medianMs: Record<string, number> };
}
export interface RouterOptions { budgets?: Map<string, Budget[]>; coolMs?: number; hedgeMs?: number; autoOrder?: boolean; now?: () => number }

const isFast = (p: LlmProvider) => !!p.fast || p.name === "gemini";
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : Infinity; };

export class FallbackProvider implements RoutedProvider {
  private coolUntil = new Map<string, number>();
  private latency = new Map<string, number[]>();
  private budgets: Map<string, Budget[]>;
  private coolMs: number; private hedgeMs: number; private autoOrder: boolean; private now: () => number;
  constructor(readonly chain: readonly LlmProvider[], o: RouterOptions | Map<string, Budget> = {}) {
    const opts: RouterOptions = o instanceof Map ? { budgets: new Map([...o].map(([k, v]) => [k, [v]])) } : o;
    this.budgets = opts.budgets ?? new Map();
    this.coolMs = opts.coolMs ?? COOL_MS; this.hedgeMs = opts.hedgeMs ?? 0; this.autoOrder = !!opts.autoOrder; this.now = opts.now ?? (() => Date.now());
  }
  get name() { return this.chain.map((p) => p.name).join(">"); }
  get model() { return this.chain[0]?.model ?? ""; }

  /** The order for this call: configured, or (auto) providers with ≥3 answers re-sorted by median latency in their slots. */
  order(): LlmProvider[] {
    const list = [...this.chain];
    if (!this.autoOrder) return list;
    const known = list.map((p, i) => ({ p, i, m: (this.latency.get(p.name) ?? []).length >= 3 ? median(this.latency.get(p.name)!) : null })).filter((x) => x.m !== null);
    const sorted = [...known].sort((a, b) => (a.m as number) - (b.m as number));
    known.forEach((slot, k) => { list[slot.i] = sorted[k].p; });
    return list;
  }

  status() {
    const t = this.now();
    return {
      order: this.order().map((p) => p.name),
      cooling: Object.fromEntries([...this.coolUntil].filter(([, u]) => u > t).map(([n, u]) => [n, u - t])),
      medianMs: Object.fromEntries([...this.latency].map(([n, xs]) => [n, median(xs)])),
    };
  }

  private skipReason(p: LlmProvider, isLast: boolean, t: number): LlmError | null {
    if (isLast) return null; // the last provider is always tried, so there is always an answer or a real error
    if ((this.coolUntil.get(p.name) ?? 0) > t) return new LlmError("rate-limited", `${p.name} cooling down`, "", p.name);
    if ((this.budgets.get(p.name) ?? []).some((b) => !b.ok(t))) return new LlmError("rate-limited", `${p.name} budget spent`, "", p.name);
    return null;
  }

  private noteFailure(err: LlmError) {
    const t = this.now();
    let cool = 0;
    if (err.kind === "quota") cool = Math.max(untilNextUtcDay(t), err.retryAfterMs);
    else if (err.kind === "rate-limited") cool = Math.max(this.coolMs, err.retryAfterMs);
    else if (err.kind === "unavailable" || err.kind === "timeout") cool = this.coolMs;
    if (cool) this.coolUntil.set(err.provider, t + cool);
  }

  private noteSuccess(r: LlmResult) {
    const xs = this.latency.get(r.provider) ?? [];
    xs.push(r.ms); if (xs.length > 20) xs.shift();
    this.latency.set(r.provider, xs);
  }

  async chat(req: LlmRequest, f?: Fetch): Promise<LlmResult> {
    const t0 = this.now();
    const total = req.timeoutMs ?? 20_000;
    const outer = req.signal;
    const chain = this.order();
    let last: LlmError | null = null;
    const tried = new Set<number>();
    // streaming: the first provider to send text owns the stream; nobody else's text is passed on
    const sink = req.onDelta;
    let owner = -1;

    const run = async (i: number, signal: AbortSignal): Promise<LlmResult> => {
      tried.add(i);
      const p = chain[i];
      const t = this.now();
      const left = total - (t - t0);
      if (left < 2000) throw last ?? new LlmError("timeout", "no time left", "", p.name);
      (this.budgets.get(p.name) ?? []).forEach((b) => b.take(t));
      const isLast = i === chain.length - 1;
      // a non-last provider gets at most 60% of what is left, so later ones still have time
      const timeoutMs = isLast ? left : Math.max(4000, Math.floor(left * 0.6));
      const onDelta = sink ? (piece: string) => { if (owner < 0) owner = i; if (owner === i && piece) sink(piece); } : undefined;
      try {
        const r = await p.chat({ ...req, timeoutMs, signal, onDelta }, f);
        if (sink && owner >= 0 && owner !== i) throw new LlmError("aborted", `${p.name} finished after another provider streamed`, "", p.name);
        if (sink && owner < 0) { owner = i; sink(r.text); } // a provider that cannot stream: its whole answer at once
        this.noteSuccess(r);
        return r;
      } catch (e) {
        const err = e instanceof LlmError ? e : new LlmError("upstream", e instanceof Error ? e.message : String(e), "", p.name);
        if (!err.provider) err.provider = p.name;
        if (sink && owner === i && err.kind !== "aborted") err.partial = true;
        if (err.kind !== "aborted") this.noteFailure(err);
        last = err.kind === "aborted" ? last : err;
        throw err;
      }
    };

    // first index ≥ i that may be tried now and was not tried yet
    const nextFrom = (i: number, fastOnly = false): number => {
      for (let j = i; j < chain.length; j++) {
        if (tried.has(j)) continue;
        if (fastOnly && !isFast(chain[j])) continue;
        const skip = this.skipReason(chain[j], j === chain.length - 1, this.now());
        if (skip) { if (!fastOnly) last = last ?? skip; continue; }
        return j;
      }
      return -1;
    };

    for (let i = nextFrom(0); i >= 0; i = nextFrom(i + 1)) {
      if (outer?.aborted) throw new LlmError("aborted", "cancelled");
      const ctl = new AbortController();
      const onOuter = () => ctl.abort();
      outer?.addEventListener("abort", onOuter, { once: true });
      try {
        const hedge = this.hedgeMs > 0 && !isFast(chain[i]) ? nextFrom(i + 1, true) : -1;
        if (hedge < 0) return await run(i, ctl.signal);
        return await this.race(run(i, ctl.signal), ctl, (sig) => run(hedge, sig));
      } catch (e) {
        const err = e as LlmError;
        if (err.partial) throw err; // the learner already sees part of this answer: no second answer after it
        if (sink && owner >= 0) throw err.kind === "aborted" && last ? last : err;
        if (err.kind !== "aborted" && !RETRYABLE.has(err.kind)) throw err;
      } finally { outer?.removeEventListener("abort", onOuter); }
    }
    throw last ?? new LlmError("not-configured", "no LLM provider configured");
  }

  /** Wait for `first`; if it has not answered within hedgeMs, also start `second` and take the first success. */
  private race(first: Promise<LlmResult>, firstCtl: AbortController, second: (signal: AbortSignal) => Promise<LlmResult>): Promise<LlmResult> {
    const secondCtl = new AbortController();
    return new Promise((resolve, reject) => {
      let done = false, pending = 1, lastErr: unknown = null;
      const win = (r: LlmResult) => { if (done) return; done = true; clearTimeout(timer); firstCtl.abort(); secondCtl.abort(); resolve(r); };
      const lose = (e: unknown) => { lastErr = e; if (--pending === 0 && !done) { done = true; clearTimeout(timer); reject(lastErr); } };
      const timer = setTimeout(() => { if (done) return; pending++; second(secondCtl.signal).then(win, lose); }, this.hedgeMs);
      first.then(win, lose);
    });
  }
}

const num = (v: string | undefined, d: number) => { const n = Number(v); return v !== undefined && v.trim() !== "" && Number.isFinite(n) ? n : d; };
const s = (v: string | undefined) => (v ?? "").trim();

export function providersFromEnv(env: Env): Partial<Record<ProviderName, LlmProvider>> {
  const out: Partial<Record<ProviderName, LlmProvider>> = {};
  if (s(env.GROQ_API_KEY)) out.groq = new GroqProvider(s(env.GROQ_API_KEY), s(env.GROQ_MODEL) || DEFAULT_GROQ_MODEL, s(env.GROQ_BASE_URL) || DEFAULT_GROQ_BASE, s(env.GROQ_REASONING_EFFORT) || undefined);
  if (s(env.CF_API_TOKEN) && s(env.CF_ACCOUNT_ID)) out.cloudflare = new CloudflareProvider(s(env.CF_API_TOKEN), s(env.CF_ACCOUNT_ID), s(env.CF_MODEL) || DEFAULT_CF_MODEL, s(env.CF_REASONING_EFFORT) || undefined);
  for (const [name, pre] of [["gonkagg", "GONKA"], ["gonkabroker", "GONKA2"]] as const) {
    const key = s(env[`${pre}_API_KEY`]), base = s(env[`${pre}_BASE_URL`]);
    if (key && base) out[name] = new GonkaProvider(key, base, s(env[`${pre}_MODEL`]) || s(env.GONKA_MODEL) || DEFAULT_GONKA_MODEL, name, s(env[`${pre}_REASONING_EFFORT`]) || undefined);
  }
  if (s(env.LLMFLUX_API_KEY)) out.llmflux = new LlmfluxProvider(s(env.LLMFLUX_API_KEY), s(env.LLMFLUX_MODEL) || DEFAULT_LLMFLUX_MODEL, s(env.LLMFLUX_BASE_URL) || DEFAULT_LLMFLUX_BASE, {
    minBalance: num(env.LLMFLUX_MIN_BALANCE, 50), maxPerDay: num(env.LLMFLUX_MAX_RPD, 3000), unknownPerDay: num(env.LLMFLUX_UNKNOWN_BALANCE_RPD, 200),
  }, s(env.LLMFLUX_REASONING_EFFORT) || undefined);
  if (s(env.GEMINI_API_KEY)) out.gemini = new GeminiProvider(s(env.GEMINI_API_KEY), s(env.TUTOR_GEMINI_MODEL) || s(env.GEMINI_MODEL) || DEFAULT_GEMINI_MODEL);
  return out;
}

const canon = (x: string): ProviderName | null => { const n = ALIASES[x] ?? x; return (DEFAULT_ORDER as readonly string[]).includes(n) ? (n as ProviderName) : null; };

/** The provider order: TUTOR_PROVIDERS, else the default, with TUTOR_PROVIDER moved to the front. */
export function orderFromEnv(env: Env): ProviderName[] {
  const listed = s(env.TUTOR_PROVIDERS).toLowerCase().split(",").map((x) => canon(x.trim())).filter((x): x is ProviderName => !!x);
  let order = listed.length ? [...new Set(listed)] : [...DEFAULT_ORDER];
  const first = canon(s(env.TUTOR_PROVIDER || env.TUTOR_LLM_PROVIDER).toLowerCase());
  if (first) order = [first, ...order.filter((p) => p !== first)];
  return order;
}

/** The configured providers in order (fastest first), or [] when none is. */
export function chainFromEnv(env: Env): LlmProvider[] {
  const all = providersFromEnv(env);
  return orderFromEnv(env).map((n) => all[n]).filter((p): p is LlmProvider => !!p);
}

export function budgetsFromEnv(env: Env): Map<string, Budget[]> {
  const DAY = 24 * 3600_000;
  return new Map<string, Budget[]>([
    ["groq", [new Budget(num(env.GROQ_MAX_RPM, 10)), new Budget(num(env.GROQ_MAX_RPD, 100), DAY)]],
    ["llmflux", [new Budget(num(env.LLMFLUX_MAX_RPM, 4))]],
    ["cloudflare", [new Budget(num(env.CF_MAX_RPM, 0)), new Budget(num(env.CF_MAX_RPD, 0), DAY)]],
    ["gonkagg", [new Budget(num(env.GONKA_MAX_RPM, 0))]],
    ["gonkabroker", [new Budget(num(env.GONKA2_MAX_RPM, 6))]],
  ]);
}

let cached: { sig: string; provider: FallbackProvider } | null = null;

/** The routed provider (cached per instance so budgets, cool-downs and latencies persist), or null. */
export function providerFromEnv(env: Env = process.env): RoutedProvider | null {
  const chain = chainFromEnv(env);
  if (!chain.length) return null;
  const sig = [chain.map((p) => `${p.name}:${p.model}`).join("|"), env.GROQ_MAX_RPM, env.GROQ_MAX_RPD, env.CF_MAX_RPM, env.CF_MAX_RPD, env.GONKA_MAX_RPM, env.GONKA2_MAX_RPM, env.LLMFLUX_MAX_RPM, env.LLMFLUX_MIN_BALANCE, env.LLMFLUX_MAX_RPD, env.LLMFLUX_UNKNOWN_BALANCE_RPD, env.TUTOR_HEDGE_MS, env.TUTOR_AUTO_ORDER].join("|");
  if (cached?.sig === sig) return cached.provider;
  cached = { sig, provider: new FallbackProvider(chain, { budgets: budgetsFromEnv(env), hedgeMs: num(env.TUTOR_HEDGE_MS, 6000), autoOrder: env.TUTOR_AUTO_ORDER === "1" }) };
  return cached.provider;
}
