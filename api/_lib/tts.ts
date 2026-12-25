// Optional cloud voice for the tutor (off unless a key is set; the device's own voice is used otherwise).
//   * Google Cloud Text-to-Speech (TUTOR_TTS_PROVIDER=google, GOOGLE_TTS_API_KEY, GOOGLE_TTS_VOICE e.g. en-US-Neural2-F):
//     returns the audio AND each word's start time (SSML <mark> time-pointing), so lip sync follows the real audio.
//     Pricing page checked 2026-12-25: Neural2 1M characters/month free, Standard/WaveNet 4M/month free, billing must
//     be enabled on the Google Cloud project; <mark> tags are not counted.
//   * Microsoft Azure Speech (TUTOR_TTS_PROVIDER=azure, AZURE_SPEECH_KEY, AZURE_SPEECH_REGION, AZURE_TTS_VOICE e.g.
//     en-US-AvaMultilingualNeural): REST returns audio only, so word timings are estimated on the device.
//     Pricing page checked 2026-12-25: Free F0 tier, 0.5M neural characters/month.
// Adding a provider = one more function returning CloudSpeech.

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export interface WordTime { text: string; start: number }
export interface CloudSpeech { provider: string; mime: string; audio: string; words: WordTime[] | null }

export function ttsProviderFromEnv(env: Env = process.env): "google" | "azure" | null {
  const p = (env.TUTOR_TTS_PROVIDER ?? "").trim().toLowerCase();
  if (p === "google" && (env.GOOGLE_TTS_API_KEY ?? "").trim()) return "google";
  if (p === "azure" && (env.AZURE_SPEECH_KEY ?? "").trim() && (env.AZURE_SPEECH_REGION ?? "").trim()) return "azure";
  return null;
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Words of a sentence as spoken (punctuation stays attached to the word it follows). */
export const splitWords = (text: string) => text.split(/\s+/).filter(Boolean);

/** SSML with a <mark name="wN"/> before each word, so Google reports when each word starts in the audio. */
export function markedSsml(text: string, rate: number): string {
  const body = splitWords(text).map((w, i) => `<mark name="w${i}"/>${xml(w)}`).join(" ");
  return `<speak><prosody rate="${Math.round(rate * 100)}%">${body}</prosody></speak>`;
}

async function google(text: string, rate: number, env: Env, f: Fetch): Promise<CloudSpeech> {
  const voice = (env.GOOGLE_TTS_VOICE ?? "en-US-Neural2-F").trim();
  const languageCode = voice.split("-").slice(0, 2).join("-") || "en-US";
  const r = await f("https://texttospeech.googleapis.com/v1beta1/text:synthesize", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": (env.GOOGLE_TTS_API_KEY ?? "").trim() },
    body: JSON.stringify({
      input: { ssml: markedSsml(text, rate) },
      voice: { languageCode, name: voice },
      audioConfig: { audioEncoding: "MP3", speakingRate: 1 },
      enableTimePointing: ["SSML_MARK"],
    }),
  });
  if (!r.ok) throw new Error(`Google TTS HTTP ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`);
  const j = (await r.json()) as { audioContent?: string; timepoints?: { markName?: string; timeSeconds?: number }[] };
  if (!j.audioContent) throw new Error("Google TTS: no audio");
  const words = splitWords(text);
  const times = new Map((j.timepoints ?? []).map((t) => [t.markName ?? "", Number(t.timeSeconds) || 0]));
  const timed = words.map((w, i) => ({ text: w, start: times.get(`w${i}`) ?? -1 }));
  return { provider: "google", mime: "audio/mpeg", audio: j.audioContent, words: timed.every((w) => w.start >= 0) ? timed : null };
}

async function azure(text: string, rate: number, env: Env, f: Fetch): Promise<CloudSpeech> {
  const region = (env.AZURE_SPEECH_REGION ?? "").trim();
  const voice = (env.AZURE_TTS_VOICE ?? "en-US-AvaMultilingualNeural").trim();
  const pct = Math.round((rate - 1) * 100);
  const ssml = `<speak version="1.0" xml:lang="en-US"><voice name="${xml(voice)}"><prosody rate="${pct >= 0 ? "+" : ""}${pct}%">${xml(text)}</prosody></voice></speak>`;
  const r = await f(`https://${encodeURIComponent(region)}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": (env.AZURE_SPEECH_KEY ?? "").trim(),
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "barfi-tutor",
    },
    body: ssml,
  });
  if (!r.ok) throw new Error(`Azure TTS HTTP ${r.status}`);
  const audio = Buffer.from(await r.arrayBuffer()).toString("base64");
  return { provider: "azure", mime: "audio/mpeg", audio, words: null };
}

export async function synthesize(text: string, rate: number, env: Env = process.env, f: Fetch = fetch): Promise<CloudSpeech | null> {
  const p = ttsProviderFromEnv(env);
  if (p === "google") return google(text, rate, env, f);
  if (p === "azure") return azure(text, rate, env, f);
  return null;
}
