// Cloudflare Workers AI through its OpenAI-compatible endpoint (docs checked 2026-12-25:
// https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/):
//   POST https://api.cloudflare.com/client/v4/accounts/{CF_ACCOUNT_ID}/ai/v1/chat/completions, Bearer CF_API_TOKEN.
// CF_MODEL defaults to @cf/meta/llama-3.3-70b-instruct-fp8-fast (fast, no thinking phase, reliable JSON;
// @cf/meta/llama-3.1-8b-instruct-fast no longer has a model page). `options.rejectIfBusy` makes a busy model fail at
// once instead of queueing, so the router moves to the next provider. Free plan: 10,000 neurons a day.
// Workers AI also has Whisper (speech to text) and MeloTTS / Aura (voices): possible later providers for api/stt.ts
// and the cloud voice, not wired yet.
import { OpenAICompatProvider } from "./openai.js";

export const DEFAULT_CF_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

export const cloudflareBase = (accountId: string) => `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/v1`;

export class CloudflareProvider extends OpenAICompatProvider {
  constructor(token: string, accountId: string, model: string = DEFAULT_CF_MODEL, reasoningEffort?: string) {
    super("cloudflare", token, cloudflareBase(accountId), model, {
      minTokens: 300, maxTokensCap: 1600, fast: true,
      reasoningEffort: reasoningEffort ?? (/gpt-oss/i.test(model) ? "low" : undefined),
      extraBody: { options: { rejectIfBusy: true } },
    });
  }
}
