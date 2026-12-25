// Picks the provider(s) from the environment and falls back from one to the other.
//   TUTOR_PROVIDER (or TUTOR_LLM_PROVIDER) = "gonka" | "gemini" chooses the primary; unset = Gonka when fully
//   configured, else Gemini. The other one, when configured, is the fallback.
// Gonka's free key allows only a few requests a minute FOR THE WHOLE KEY (GONKA_MAX_RPM, default 6), so this
// instance keeps a small budget and goes straight to the fallback when it is spent instead of collecting 429s. After
// a 429 or 503 from a provider it is skipped for a short cool-down. Memory is per function instance (a speed bump).
import { LlmError, type Env, type Fetch, type LlmProvider, type LlmRequest, type LlmResult } from "./types.js";
import { DEFAULT_GONKA_MODEL, GonkaProvider } from "./gonka.js";
import { DEFAULT_GEMINI_MODEL, GeminiProvider } from "./gemini.js";

const RETRYABLE = new Set(["rate-limited", "unavailable", "timeout", "upstream", "empty", "bad-request"]);

/** Sliding-window request budget per provider (in this instance). */
export class Budget {
  private hits: number[] = [];
  constructor(private max: number, private windowMs = 60_000) {}
  take(now = Date.now()): boolean {
    this.hits = this.hits.filter((t) => now - t < this.windowMs);
    if (this.max > 0 && this.hits.length >= this.max) return false;
    this.hits.push(now);
    return true;
  }
}

export interface RoutedProvider extends LlmProvider {
  readonly chain: readonly LlmProvider[];
}

/** Tries each provider in turn; a provider is skipped while it cools down or its budget is spent. */
export class FallbackProvider implements RoutedProvider {
  private coolUntil = new Map<string, number>();
  constructor(readonly chain: readonly LlmProvider[], private budgets: Map<string, Budget> = new Map(), private coolMs = 20_000, private now = () => Date.now()) {}
  get name() { return this.chain.map((p) => p.name).join(">"); }
  get model() { return this.chain[0]?.model ?? ""; }

  async chat(req: LlmRequest, f?: Fetch): Promise<LlmResult> {
    let last: LlmError | null = null;
    const t0 = this.now();
    const total = req.timeoutMs ?? 20_000;
    for (let i = 0; i < this.chain.length; i++) {
      const p = this.chain[i];
      const isLast = i === this.chain.length - 1;
      const t = this.now();
      if (!isLast && (this.coolUntil.get(p.name) ?? 0) > t) { last = new LlmError("rate-limited", `${p.name} cooling down`, "", p.name); continue; }
      const budget = this.budgets.get(p.name);
      if (!isLast && budget && !budget.take(t)) { last = new LlmError("rate-limited", `${p.name} budget spent`, "", p.name); continue; }
      // leave the later providers some time: the first gets at most 60% of the budget when a fallback exists
      const left = total - (t - t0);
      const timeoutMs = isLast ? left : Math.max(4000, Math.floor(left * 0.6));
      if (left < 2000) break;
      try {
        return await p.chat({ ...req, timeoutMs }, f);
      } catch (e) {
        const err = e instanceof LlmError ? e : new LlmError("upstream", e instanceof Error ? e.message : String(e), "", p.name);
        last = err;
        if (err.kind === "rate-limited" || err.kind === "unavailable") this.coolUntil.set(p.name, this.now() + this.coolMs);
        if (!RETRYABLE.has(err.kind)) throw err;
      }
    }
    throw last ?? new LlmError("not-configured", "no LLM provider configured");
  }
}

export function gonkaFromEnv(env: Env): GonkaProvider | null {
  const key = (env.GONKA_API_KEY ?? "").trim(), base = (env.GONKA_BASE_URL ?? "").trim();
  if (!key || !base) return null;
  return new GonkaProvider(key, base, (env.GONKA_MODEL ?? "").trim() || DEFAULT_GONKA_MODEL);
}

export function geminiFromEnv(env: Env): GeminiProvider | null {
  const key = (env.GEMINI_API_KEY ?? "").trim();
  return key ? new GeminiProvider(key, (env.TUTOR_GEMINI_MODEL || env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim()) : null;
}

/** "gonka" | "gemini" | null from TUTOR_PROVIDER / TUTOR_LLM_PROVIDER. */
export function wantedPrimary(env: Env): "gonka" | "gemini" | null {
  const w = (env.TUTOR_PROVIDER || env.TUTOR_LLM_PROVIDER || "").trim().toLowerCase();
  return w === "gonka" || w === "gemini" ? w : null;
}

/** The provider chain the environment configures (primary first), or [] when none is. */
export function chainFromEnv(env: Env): LlmProvider[] {
  const gonka = gonkaFromEnv(env), gemini = geminiFromEnv(env);
  const order = wantedPrimary(env) === "gemini" ? [gemini, gonka] : [gonka, gemini];
  return order.filter((p): p is GonkaProvider | GeminiProvider => !!p);
}

let cached: { sig: string; provider: FallbackProvider } | null = null;

/** The routed provider (cached per instance so budgets and cool-downs persist between requests), or null. */
export function providerFromEnv(env: Env = process.env): RoutedProvider | null {
  const chain = chainFromEnv(env);
  if (!chain.length) return null;
  const sig = chain.map((p) => `${p.name}:${p.model}`).join("|") + `|${env.GONKA_MAX_RPM ?? ""}`;
  if (cached?.sig === sig) return cached.provider;
  const rpm = Number(env.GONKA_MAX_RPM ?? 6);
  const budgets = new Map<string, Budget>([["gonka", new Budget(Number.isFinite(rpm) && rpm >= 0 ? rpm : 6)]]);
  cached = { sig, provider: new FallbackProvider(chain, budgets) };
  return cached.provider;
}
