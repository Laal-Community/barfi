// Gonka through OpenAI-compatible brokers. Two can be configured, tried in order:
//   GONKA_BASE_URL / GONKA_API_KEY / GONKA_MODEL     e.g. Proxy by Gonka.gg, https://api.proxy.gonka.gg/v1
//                                                    (free tokens, no per-key RPM; per-model queue, 429 when full)
//   GONKA2_BASE_URL / GONKA2_API_KEY / GONKA2_MODEL  e.g. GonkaBroker, https://proxy.gonkabroker.com/v1
//                                                    (free key: ~6 requests a minute for the whole key → GONKA2_MAX_RPM)
// Optional GONKA_REASONING_EFFORT / GONKA2_REASONING_EFFORT (only if the model accepts reasoning_effort).
import { OpenAICompatProvider } from "./openai.js";

export { chatCompletionsUrl } from "./openai.js";
export const GONKA_MIN_TOKENS = 600;
export const GONKA_MAX_TOKENS = 2400;
export const DEFAULT_GONKA_MODEL = "deepseek-ai/DeepSeek-V4-Flash-0731";

export class GonkaProvider extends OpenAICompatProvider {
  constructor(key: string, base: string, model: string, name = "gonka", reasoningEffort?: string) {
    super(name, key, base, model, { minTokens: GONKA_MIN_TOKENS, maxTokensCap: GONKA_MAX_TOKENS, reasoningEffort });
  }
}
