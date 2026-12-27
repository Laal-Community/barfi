// LLMFlux (OpenAI-compatible gateway, https://api.llmflux.dev/v1): the owner's student credits pay for fast answers.
//   LLMFLUX_API_KEY     the key (server only; never sent to the app)
//   LLMFLUX_MODEL       default sensenova-6.8-flash (benchmarked 2026-12-27: correct answers in clean written Dari,
//                       short and plain text; the faster ministral-14b-2512 got 3 + 2 * 2 wrong and wrote Iranian
//                       colloquial Persian)
//   LLMFLUX_BASE_URL    default https://api.llmflux.dev/v1
//
// SPEND GUARD (owner rule, Dec 2026): the credits are shared with Kankorly, so at least $50 must stay untouched.
// Before a call the balance from GET {base}/usage (credits_remaining, 1 credit = $1) is checked. It is cached for a
// minute and refreshed in the background, and each call made since the last reading is subtracted at a conservative
// estimate. When the balance minus the next call's cost would fall below LLMFLUX_MIN_BALANCE (default 50), LLMFlux is
// skipped ("quota") and the next provider answers. When the balance cannot be read, only a small number of calls a day
// is allowed (LLMFLUX_UNKNOWN_BALANCE_RPD, default 200), and every instance also has a hard daily cap
// (LLMFLUX_MAX_RPD, default 3000). Rate limit: the free plan allows 5 requests a minute for the whole account (shared
// with Kankorly); LLMFLUX_MAX_RPM (default 4, router.ts) skips LLMFlux before it says 429, and a 429 cools it down.
import { OpenAICompatProvider } from "./openai.js";
import { LlmError, timedFetch, type Fetch, type LlmRequest, type LlmResult } from "./types.js";

export const DEFAULT_LLMFLUX_BASE = "https://api.llmflux.dev/v1";
export const DEFAULT_LLMFLUX_MODEL = "sensenova-6.8-flash";

export interface GuardOptions {
  /** Credits ($) that must stay untouched. */
  minBalance?: number;
  /** Estimated cost of one call in credits (a Barfi answer is ~2.5k tokens; 1M tokens = 1 credit). */
  estCostPerCall?: number;
  /** How long a balance reading counts as fresh. */
  freshMs?: number;
  /** A reading older than this is not trusted at all. */
  staleMs?: number;
  maxPerDay?: number;
  unknownPerDay?: number;
  now?: () => number;
}

const DAY = 24 * 3600_000;

/** Per-instance spend guard for the shared LLMFlux credits. */
export class LlmfluxGuard {
  private balance: number | null = null;
  private readAt = 0;
  private callsSinceRead = 0;
  private refreshing: Promise<void> | null = null;
  private day: number[] = [];
  private unknownDay: number[] = [];
  readonly minBalance: number; readonly estCostPerCall: number;
  private freshMs: number; private staleMs: number; private maxPerDay: number; private unknownPerDay: number; private now: () => number;

  constructor(private usageUrl: string, private key: string, o: GuardOptions = {}) {
    this.minBalance = o.minBalance ?? 50; this.estCostPerCall = o.estCostPerCall ?? 0.01;
    this.freshMs = o.freshMs ?? 60_000; this.staleMs = o.staleMs ?? 30 * 60_000;
    this.maxPerDay = o.maxPerDay ?? 3000; this.unknownPerDay = o.unknownPerDay ?? 200; this.now = o.now ?? (() => Date.now());
  }

  /** The balance as the guard believes it now (last reading minus the calls made since), or null when unknown. */
  estimate(): number | null {
    if (this.balance === null || this.now() - this.readAt > this.staleMs) return null;
    return this.balance - this.callsSinceRead * this.estCostPerCall;
  }

  private async refresh(f: Fetch): Promise<void> {
    try {
      const r = await timedFetch(f, this.usageUrl, { method: "GET", headers: { accept: "application/json", authorization: `Bearer ${this.key}` } }, 2500, "llmflux-usage");
      if (!r.ok) return;
      const j = (await r.json().catch(() => null)) as { credits_remaining?: unknown; balance?: { credits?: unknown } } | null;
      const c = Number(j?.credits_remaining ?? j?.balance?.credits);
      if (!Number.isFinite(c)) return;
      this.balance = c; this.readAt = this.now(); this.callsSinceRead = 0;
    } catch { /* keep the last reading */ }
  }

  /** null when a call may go ahead (and counts it), else the reason LLMFlux is skipped. */
  async check(f: Fetch): Promise<LlmError | null> {
    const t = this.now();
    this.day = this.day.filter((x) => t - x < DAY);
    this.unknownDay = this.unknownDay.filter((x) => t - x < DAY);
    if (this.day.length >= this.maxPerDay) return new LlmError("quota", "llmflux daily cap reached", "", "llmflux");
    const age = t - this.readAt;
    if (this.balance === null || age > this.staleMs) {
      // nothing usable: wait for a reading (once), so the first call never spends blindly
      this.refreshing ??= this.refresh(f).finally(() => { this.refreshing = null; });
      await this.refreshing;
    } else if (age > this.freshMs && !this.refreshing) {
      // a recent reading: decide on it now and refresh in the background (no added latency)
      this.refreshing = this.refresh(f).finally(() => { this.refreshing = null; });
    }
    const est = this.estimate();
    if (est === null) {
      if (this.unknownDay.length >= this.unknownPerDay) return new LlmError("quota", "llmflux balance unknown; cautious daily cap reached", "", "llmflux");
      this.unknownDay.push(t);
    } else if (est - this.estCostPerCall < this.minBalance) {
      return new LlmError("quota", `llmflux balance would fall below ${this.minBalance}`, "", "llmflux", 3600_000);
    }
    this.day.push(t);
    this.callsSinceRead++;
    return null;
  }
}

export class LlmfluxProvider extends OpenAICompatProvider {
  readonly guard: LlmfluxGuard;
  constructor(key: string, model: string = DEFAULT_LLMFLUX_MODEL, base = DEFAULT_LLMFLUX_BASE, guard?: GuardOptions | LlmfluxGuard, reasoningEffort?: string) {
    super("llmflux", key, base, model, { minTokens: 400, maxTokensCap: 1600, reasoningEffort });
    this.guard = guard instanceof LlmfluxGuard ? guard : new LlmfluxGuard(`${base.trim().replace(/\/+$/, "")}/usage`, key, guard);
  }

  async chat(req: LlmRequest, f: Fetch = fetch): Promise<LlmResult> {
    const block = await this.guard.check(f);
    if (block) throw block;
    return super.chat(req, f);
  }
}
