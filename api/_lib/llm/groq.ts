// Groq (OpenAI-compatible, very fast): GROQ_API_KEY, GROQ_MODEL (default openai/gpt-oss-20b), GROQ_BASE_URL (default
// https://api.groq.com/openai/v1), GROQ_REASONING_EFFORT (default "low" for gpt-oss models: ~0.3 s answers).
// Free accounts have small limits (checked 2026-12-25 on the account in use: 10 requests/minute, 100 requests/day,
// 8K tokens/minute per model), so Groq goes first for speed while its quota lasts and is skipped when it says 429.
// Speech to text (Whisper) for api/stt.ts is here too: the audio is sent once and never stored.
import { OpenAICompatProvider } from "./openai.js";
import { LlmError, httpError, timedFetch, type Fetch } from "./types.js";

export const DEFAULT_GROQ_BASE = "https://api.groq.com/openai/v1";
export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
export const DEFAULT_GROQ_STT_MODEL = "whisper-large-v3-turbo";

export class GroqProvider extends OpenAICompatProvider {
  constructor(key: string, model: string, base = DEFAULT_GROQ_BASE, reasoningEffort?: string) {
    // gpt-oss models think first; "low" keeps that short. Other models get no reasoning_effort unless configured.
    super("groq", key, base, model, { minTokens: 400, maxTokensCap: 1600, fast: true, reasoningEffort: reasoningEffort ?? (/gpt-oss/i.test(model) ? "low" : undefined) });
  }
}

export interface Transcript { text: string; language: string | null; confidence: number | null; seconds: number | null }

/**
 * Whisper transcription through Groq's /audio/transcriptions. `language` is an ISO-639-1 hint ("en"); English
 * practice passes "en" so Dari/Pashto words are not forced into English, the learner's own words come back as text.
 * Confidence is estimated from the segments' avg_logprob (0..1) when the provider returns them.
 */
export async function transcribe(audio: Uint8Array, mime: string, o: { key: string; base?: string; model?: string; language?: string; timeoutMs?: number }, f: Fetch = fetch): Promise<Transcript> {
  const form = new FormData();
  const ext = /webm/.test(mime) ? "webm" : /ogg|opus/.test(mime) ? "ogg" : /mp4|m4a|aac/.test(mime) ? "m4a" : /wav/.test(mime) ? "wav" : /mpeg|mp3/.test(mime) ? "mp3" : "webm";
  form.append("file", new Blob([audio as BlobPart], { type: mime }), `speech.${ext}`);
  form.append("model", o.model || DEFAULT_GROQ_STT_MODEL);
  form.append("response_format", "verbose_json");
  form.append("temperature", "0");
  if (o.language) form.append("language", o.language);
  const r = await timedFetch(f, `${(o.base || DEFAULT_GROQ_BASE).replace(/\/+$/, "")}/audio/transcriptions`, {
    method: "POST", headers: { authorization: `Bearer ${o.key}` }, body: form,
  }, o.timeoutMs ?? 15_000, "groq-stt");
  if (!r.ok) throw await httpError(r, "groq-stt");
  const j = (await r.json().catch(() => null)) as { text?: string; language?: string; duration?: number; segments?: { avg_logprob?: number; no_speech_prob?: number }[] } | null;
  if (!j || typeof j.text !== "string") throw new LlmError("upstream", "groq-stt answered without text", "", "groq-stt");
  const segs = Array.isArray(j.segments) ? j.segments.filter((s) => typeof s.avg_logprob === "number") : [];
  const confidence = segs.length ? Math.max(0, Math.min(1, Math.exp(segs.reduce((a, s) => a + (s.avg_logprob as number), 0) / segs.length))) : null;
  return { text: j.text.trim(), language: j.language ?? null, confidence, seconds: typeof j.duration === "number" ? j.duration : null };
}
