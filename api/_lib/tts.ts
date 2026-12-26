// Optional cloud voice for the tutor (off unless a key is set; the device's own voice is used otherwise).
//   * Google Cloud Text-to-Speech (TUTOR_TTS_PROVIDER=google, GOOGLE_TTS_API_KEY, GOOGLE_TTS_VOICE e.g. en-US-Neural2-F):
//     returns the audio AND each word's start time (SSML <mark> time-pointing), so lip sync follows the real audio.
//     Pricing page checked 2026-12-25: Neural2 1M characters/month free, Standard/WaveNet 4M/month free, billing must
//     be enabled on the Google Cloud project; <mark> tags are not counted.
//   * Microsoft Azure Speech (TUTOR_TTS_PROVIDER=azure, AZURE_SPEECH_KEY, AZURE_SPEECH_REGION, AZURE_TTS_VOICE e.g.
//     en-US-AvaMultilingualNeural): REST returns audio only, so word timings are estimated on the device.
//     Pricing page checked 2026-12-25: Free F0 tier, 0.5M neural characters/month.
//   * ElevenLabs (ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID, ELEVENLABS_MODEL=eleven_v4_turbo): the voice for Barfi's
//     Dari and Pashto explanations (language_code fa / ps), and for English too when TUTOR_TTS_PROVIDER=elevenlabs.
//     /with-timestamps gives each character's time -> word times -> lip sync. Free plan (pricing page checked
//     2026-12-25): 10k credits/month, 1 credit per character on v4 (0.5 on Turbo/Flash via the API), no commercial
//     licence on Free. Repeated lines are cached; when the quota is used up the provider rests for an hour and the
//     device voice speaks instead.
//   * Cloudflare Workers AI, Deepgram Aura (CF_ACCOUNT_ID, CF_API_TOKEN; CF_TTS_MODEL default @cf/deepgram/aura-2-en,
//     CF_TTS_SPEAKER default asteria): the DEFAULT English voice whenever the Cloudflare vars are set and
//     TUTOR_TTS_PROVIDER does not pick another. Audio only (no timings), so word starts are estimated here from the
//     text and the MP3's real duration. If Aura fails, English falls back to ElevenLabs (language_code en), then
//     the device voice.
// Adding a provider = one more function returning CloudSpeech.
//
// Streaming (synthesizeStream, used by action "tts" with stream: true): raw 16-bit mono PCM at 24 kHz piped to the app
// as it is made, so Barfi starts talking ~0.3 s after the request instead of after the whole line (Aura took 4-5 s
// for a 100-character reply). Aura: Workers AI encoding linear16 / container none streams by itself. ElevenLabs:
// /stream?output_format=pcm_24000 (pcm_24000 is on the Free plan; optimize_streaming_latency is refused by the v3/v4
// models, so it is only sent for the older flash/turbo ones). Google and Azure don't stream here: null -> JSON path.

import { forSpeech } from "./tts/pronunciation.js";

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export interface WordTime { text: string; start: number }
export interface CloudSpeech { provider: string; mime: string; audio: string; words: WordTime[] | null }

export type TtsLang = "en" | "fa" | "ps";
export type TtsProvider = "google" | "azure" | "elevenlabs" | "aura";

const auraOn = (env: Env) => !!(env.CF_ACCOUNT_ID ?? "").trim() && (!!(env.CF_API_TOKEN ?? "").trim() || (env.CF_AI_ENABLED ?? "") === "1");
const elevenOn = (env: Env) => !!(env.ELEVENLABS_API_KEY ?? "").trim() || (env.ELEVENLABS_ENABLED ?? "") === "1";

/** The cloud voice for English lines, or null (the device voice speaks). */
export function ttsProviderFromEnv(env: Env = process.env): TtsProvider | null {
  const p = (env.TUTOR_TTS_PROVIDER ?? "").trim().toLowerCase();
  if (p === "google" && (env.GOOGLE_TTS_API_KEY ?? "").trim()) return "google";
  if (p === "azure" && (env.AZURE_SPEECH_KEY ?? "").trim() && (env.AZURE_SPEECH_REGION ?? "").trim()) return "azure";
  if (p === "elevenlabs" && elevenOn(env)) return "elevenlabs";
  if ((p === "aura" || p === "") && auraOn(env)) return "aura";
  if (p === "" && elevenOn(env)) return "elevenlabs";
  return null;
}

/** Which languages have a cloud voice now (Dari/Pashto only through ElevenLabs). */
export function ttsLanguages(env: Env = process.env, now = Date.now()): Record<TtsLang, boolean> {
  const eleven = elevenOn(env) && now >= elevenRestUntil;
  const p = ttsProviderFromEnv(env);
  return { en: !!p && (p !== "elevenlabs" || eleven), fa: eleven, ps: eleven };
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

// ---- Cloudflare Workers AI: Deepgram Aura
/** Duration of a CBR MP3 from its first frame header (Aura sends CBR), or 0 when it can't be read. */
export function mp3Seconds(b: Uint8Array): number {
  let i = 0;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) i = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]); // ID3v2
  for (; i + 4 < b.length; i++) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) continue;
    const ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, bi = b[i + 2] >> 4;
    if (layer !== 1 || bi === 0 || bi === 15 || ver === 1) continue; // Layer III only
    const v1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
    const v2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
    const kbps = (ver === 3 ? v1 : v2)[bi];
    return ((b.length - i) * 8) / (kbps * 1000);
  }
  return 0;
}

/** Word starts spread over `seconds` by spoken weight (letters, plus a pause after , . ! ?). */
export function estimateWordTimes(text: string, seconds: number): WordTime[] | null {
  const words = splitWords(text);
  if (!words.length || !(seconds > 0)) return null;
  const w = words.map((x) => Math.max(2, x.replace(/[^\p{L}\p{N}]/gu, "").length) + (/[.!?]$/.test(x) ? 4 : /[,;:]$/.test(x) ? 2 : 0) + 1);
  const total = w.reduce((a, c) => a + c, 0), lead = Math.min(0.15, seconds * 0.04), span = seconds - lead - Math.min(0.2, seconds * 0.05);
  let acc = 0;
  return words.map((t, i) => { const start = lead + (acc / total) * span; acc += w[i]; return { text: t, start: Math.round(start * 1000) / 1000 }; });
}

async function aura(text: string, env: Env, f: Fetch): Promise<CloudSpeech> {
  const model = (env.CF_TTS_MODEL || "@cf/deepgram/aura-2-en").trim();
  const speaker = (env.CF_TTS_SPEAKER || "asteria").trim();
  const key = `aura|${model}|${speaker}|${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const headers: Record<string, string> = { "content-type": "application/json" };
  const token = (env.CF_API_TOKEN ?? "").trim();
  if (token) headers.authorization = `Bearer ${token}`;
  const r = await f(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent((env.CF_ACCOUNT_ID ?? "").trim())}/ai/run/${model}`, {
    method: "POST", headers, body: JSON.stringify({ text, speaker, encoding: "mp3" }),
  });
  if (!r.ok) throw new Error(`Aura TTS HTTP ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length < 200) throw new Error("Aura TTS: no audio");
  const out: CloudSpeech = { provider: "aura", mime: "audio/mpeg", audio: Buffer.from(bytes).toString("base64"), words: estimateWordTimes(text, mp3Seconds(bytes)) };
  cache.set(key, out);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
  return out;
}

// ---- ElevenLabs
let elevenRestUntil = 0;
const cache = new Map<string, CloudSpeech>();
const CACHE_MAX = 120;
/** Tests only. */
export function resetTtsState() { elevenRestUntil = 0; cache.clear(); pcmCache.clear(); }

/** Word start times from ElevenLabs' character alignment. */
export function elevenAlignmentWords(a: { characters?: string[]; character_start_times_seconds?: number[] } | null | undefined): WordTime[] | null {
  if (!a?.characters?.length || !a.character_start_times_seconds?.length) return null;
  const out: WordTime[] = [];
  let cur: WordTime | null = null;
  a.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) { if (cur) { out.push(cur); cur = null; } return; }
    if (!cur) cur = { text: ch, start: Number(a.character_start_times_seconds![i]) || 0 }; else cur.text += ch;
  });
  if (cur) out.push(cur);
  return out.length ? out : null;
}

async function eleven(text: string, rate: number, lang: TtsLang, env: Env, f: Fetch): Promise<CloudSpeech | null> {
  if (Date.now() < elevenRestUntil) return null;
  const voice = (env.ELEVENLABS_VOICE_ID || "hpp4J3VqNfWAUOO0d1Us").trim();
  const model = (env.ELEVENLABS_MODEL || "eleven_v4_turbo").trim();
  const key = `${voice}|${model}|${lang}|${rate.toFixed(2)}|${text}`;
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const headers: Record<string, string> = { "content-type": "application/json", accept: "application/json" };
  const apiKey = (env.ELEVENLABS_API_KEY ?? "").trim();
  if (apiKey) headers["xi-api-key"] = apiKey;
  const r = await f(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_22050_32`, {
    method: "POST", headers,
    body: JSON.stringify({ text, model_id: model, language_code: lang, voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: Math.max(0.7, Math.min(1.2, rate)) } }),
  });
  if (r.status === 401 || r.status === 402 || r.status === 429) {
    // quota used up (or the key refused): rest for an hour, the device voice speaks meanwhile
    elevenRestUntil = Date.now() + 60 * 60_000;
    return null;
  }
  if (!r.ok) throw new Error(`ElevenLabs HTTP ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`);
  const j = (await r.json()) as { audio_base64?: string; alignment?: { characters?: string[]; character_start_times_seconds?: number[] }; normalized_alignment?: { characters?: string[]; character_start_times_seconds?: number[] } };
  if (!j.audio_base64) throw new Error("ElevenLabs: no audio");
  const out: CloudSpeech = { provider: "elevenlabs", mime: "audio/mpeg", audio: j.audio_base64, words: elevenAlignmentWords(j.alignment ?? j.normalized_alignment) };
  cache.set(key, out);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
  return out;
}

// ---- Streaming (raw PCM)
export const STREAM_RATE = 24_000;
export interface CloudStream { provider: string; rate: number; body: AsyncIterable<Uint8Array> }

/** Whole lines already streamed once (16-bit PCM), so a repeated line costs no quota and starts at once. */
const pcmCache = new Map<string, Uint8Array>();
const PCM_CACHE_MAX = 40, PCM_ENTRY_MAX = 640_000;

async function* chunksOf(body: ReadableStream<Uint8Array> | null): AsyncIterable<Uint8Array> {
  if (!body) return;
  const reader = body.getReader();
  try { for (;;) { const { done, value } = await reader.read(); if (done) return; if (value?.length) yield value; } }
  finally { try { reader.releaseLock(); } catch { /* already released */ } }
}

/** Passes the chunks on and keeps a copy of a complete, small line in the cache. */
async function* teeToCache(key: string, src: AsyncIterable<Uint8Array>): AsyncIterable<Uint8Array> {
  const parts: Uint8Array[] = [];
  let n = 0;
  for await (const c of src) { if (n <= PCM_ENTRY_MAX) { parts.push(c); n += c.length; } yield c; }
  if (n < 2000 || n > PCM_ENTRY_MAX) return;
  const all = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  pcmCache.set(key, all);
  if (pcmCache.size > PCM_CACHE_MAX) pcmCache.delete(pcmCache.keys().next().value as string);
}
async function* once(b: Uint8Array): AsyncIterable<Uint8Array> { yield b; }

function cachedStream(provider: string, key: string, open: () => Promise<CloudStream | null>): Promise<CloudStream | null> {
  const hit = pcmCache.get(key);
  if (hit) { pcmCache.delete(key); pcmCache.set(key, hit); return Promise.resolve({ provider, rate: STREAM_RATE, body: once(hit) }); }
  return open().then((s) => (s ? { ...s, body: teeToCache(key, s.body) } : null));
}

function auraStream(text: string, env: Env, f: Fetch): Promise<CloudStream | null> {
  const model = (env.CF_TTS_MODEL || "@cf/deepgram/aura-2-en").trim();
  const speaker = (env.CF_TTS_SPEAKER || "asteria").trim();
  return cachedStream("aura", `pcm|aura|${model}|${speaker}|${text}`, async () => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    const token = (env.CF_API_TOKEN ?? "").trim();
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await f(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent((env.CF_ACCOUNT_ID ?? "").trim())}/ai/run/${model}`, {
      method: "POST", headers, body: JSON.stringify({ text, speaker, encoding: "linear16", container: "none", sample_rate: STREAM_RATE }),
    });
    if (!r.ok) throw new Error(`Aura TTS HTTP ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`);
    if ((r.headers.get("content-type") ?? "").includes("json")) throw new Error(`Aura TTS: ${(await r.text().catch(() => "")).slice(0, 200)}`);
    return { provider: "aura", rate: STREAM_RATE, body: chunksOf(r.body) };
  });
}

/** Models that accept optimize_streaming_latency (the v3/v4 models refuse it with 400 unsupported_model). */
export const elevenTakesLatencyHint = (model: string) => !/^eleven_v[34]/.test(model);

function elevenStream(text: string, rate: number, lang: TtsLang, env: Env, f: Fetch): Promise<CloudStream | null> {
  if (Date.now() < elevenRestUntil) return Promise.resolve(null);
  const voice = (env.ELEVENLABS_VOICE_ID || "hpp4J3VqNfWAUOO0d1Us").trim();
  const model = (env.ELEVENLABS_MODEL || "eleven_v4_turbo").trim();
  const speed = Math.max(0.7, Math.min(1.2, rate));
  return cachedStream("elevenlabs", `pcm|${voice}|${model}|${lang}|${speed.toFixed(2)}|${text}`, async () => {
    const headers: Record<string, string> = { "content-type": "application/json", accept: "audio/pcm" };
    const apiKey = (env.ELEVENLABS_API_KEY ?? "").trim();
    if (apiKey) headers["xi-api-key"] = apiKey;
    const q = `output_format=pcm_${STREAM_RATE}${elevenTakesLatencyHint(model) ? "&optimize_streaming_latency=3" : ""}`;
    const r = await f(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}/stream?${q}`, {
      method: "POST", headers,
      body: JSON.stringify({ text, model_id: model, language_code: lang, voice_settings: { stability: 0.5, similarity_boost: 0.75, speed } }),
    });
    if (r.status === 401 || r.status === 402 || r.status === 429) { elevenRestUntil = Date.now() + 60 * 60_000; return null; }
    if (!r.ok) throw new Error(`ElevenLabs HTTP ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`);
    return { provider: "elevenlabs", rate: STREAM_RATE, body: chunksOf(r.body) };
  });
}

/** Streams `text` as raw PCM with the cloud voice for its language; null when that voice can't stream (Google,
 *  Azure) or there is none - the caller then uses synthesize() (JSON) or the device voice. */
export async function synthesizeStream(shown: string, rate: number, env: Env = process.env, f: Fetch = fetch, lang: TtsLang = "en"): Promise<CloudStream | null> {
  const text = forSpeech(shown, lang);
  if (lang === "fa" || lang === "ps") return elevenOn(env) ? elevenStream(text, rate, lang, env, f) : null;
  const p = ttsProviderFromEnv(env);
  if (p === "elevenlabs") return elevenStream(text, rate, "en", env, f);
  if (p === "aura") {
    try { return await auraStream(text, env, f); } catch (e) {
      console.warn("[tts] Aura stream failed, falling back:", (e as Error).message);
      return elevenOn(env) ? elevenStream(text, rate, "en", env, f) : null;
    }
  }
  return null;
}

/** Speaks `text` with the cloud voice for its language, or null when there is none (the device voice speaks then). */
export async function synthesize(shown: string, rate: number, env: Env = process.env, f: Fetch = fetch, lang: TtsLang = "en"): Promise<CloudSpeech | null> {
  // the owner's pronunciation fix-ups (api/_lib/tts/pronunciation.ts) change only what the voice reads
  const text = forSpeech(shown, lang);
  if (lang === "fa" || lang === "ps") return elevenOn(env) ? eleven(text, rate, lang, env, f) : null;
  const p = ttsProviderFromEnv(env);
  if (p === "google") return google(text, rate, env, f);
  if (p === "azure") return azure(text, rate, env, f);
  if (p === "elevenlabs") return eleven(text, rate, "en", env, f);
  if (p === "aura") {
    try { return await aura(text, env, f); } catch (e) {
      console.warn("[tts] Aura failed, falling back:", (e as Error).message);
      return elevenOn(env) ? eleven(text, rate, "en", env, f) : null;
    }
  }
  return null;
}
