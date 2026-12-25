// Google Gemini (AI Studio), the key Barfi's AI teacher already uses: GEMINI_API_KEY, GEMINI_MODEL (or
// TUTOR_GEMINI_MODEL for the tutor only). Thinking is turned off (fast, short spoken replies) and JSON mode is used.
import { DEFAULT_TIMEOUT, LlmError, httpError, timedFetch, type Fetch, type LlmProvider, type LlmRequest, type LlmResult } from "./types.js";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export class GeminiProvider implements LlmProvider {
  readonly name = "gemini";
  constructor(private key: string, readonly model: string) {}

  async chat(req: LlmRequest, f: Fetch = fetch): Promise<LlmResult> {
    const t0 = Date.now();
    // Gemini wants the conversation to start with the user and calls the assistant "model".
    const msgs = [...req.messages];
    while (msgs.length && msgs[0].role === "assistant") msgs.shift();
    if (!msgs.length) msgs.push({ role: "user", content: "(start)" });
    const r = await timedFetch(f, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": this.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: {
          temperature: req.temperature ?? 0.7, maxOutputTokens: req.maxTokens ?? 700, thinkingConfig: { thinkingBudget: 0 },
          ...(req.json ? { responseMimeType: "application/json" } : {}),
        },
        safetySettings: ["HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT"]
          .map((category) => ({ category, threshold: "BLOCK_MEDIUM_AND_ABOVE" })),
      }),
    }, req.timeoutMs ?? DEFAULT_TIMEOUT, this.name);
    if (!r.ok) throw await httpError(r, this.name);
    const data = (await r.json().catch(() => null)) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] } | null;
    const text = (data?.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim();
    if (!text) throw new LlmError("empty", "gemini answered with no text", "", this.name);
    return { text, provider: this.name, model: this.model, ms: Date.now() - t0 };
  }
}
