import { describe, expect, it, beforeEach } from "vitest";
import { elevenTakesLatencyHint, estimateWordTimes, mp3Seconds, resetTtsState, synthesize, synthesizeStream, ttsLanguages, ttsProviderFromEnv } from "./tts";

// 48 kbps MPEG-1 Layer III frame header (FF FB 30 ..) followed by 6000 bytes -> 1 s
const mp3 = () => { const b = new Uint8Array(6000); b.set([0xff, 0xfb, 0x30, 0x64]); return b; };
const CF = { CF_ACCOUNT_ID: "acct", CF_API_TOKEN: "tok" };

describe("English voice: Deepgram Aura on Workers AI", () => {
  beforeEach(() => resetTtsState());
  it("is the default English provider when the Cloudflare vars are set", () => {
    expect(ttsProviderFromEnv(CF)).toBe("aura");
    expect(ttsProviderFromEnv({ ...CF, TUTOR_TTS_PROVIDER: "elevenlabs", ELEVENLABS_API_KEY: "k" })).toBe("elevenlabs");
    expect(ttsProviderFromEnv({})).toBeNull();
    expect(ttsLanguages(CF).en).toBe(true);
  });
  it("reads the MP3 duration and estimates word starts in order", () => {
    expect(mp3Seconds(mp3())).toBeCloseTo(1, 2);
    const w = estimateWordTimes("Great job! Now tell me.", 2)!;
    expect(w.map((x) => x.text)).toEqual(["Great", "job!", "Now", "tell", "me."]);
    for (let i = 1; i < w.length; i++) expect(w[i].start).toBeGreaterThan(w[i - 1].start);
    expect(w[w.length - 1].start).toBeLessThan(2);
  });
  it("calls aura-2-en with the speaker and returns audio + word times", async () => {
    let url = "", body: Record<string, unknown> = {};
    const f = (async (u: string, init: RequestInit) => { url = u; body = JSON.parse(String(init.body)); return new Response(mp3(), { status: 200 }); }) as unknown as typeof fetch;
    const r = await synthesize("Great job!", 1, CF, f, "en");
    expect(url).toContain("/accounts/acct/ai/run/@cf/deepgram/aura-2-en");
    expect(body).toMatchObject({ speaker: "asteria" });
    expect(r?.provider).toBe("aura");
    expect(r?.words?.length).toBe(2);
  });
  it("falls back to ElevenLabs when Aura fails", async () => {
    const f = (async (u: string) => u.includes("cloudflare")
      ? new Response("down", { status: 500 })
      : new Response(JSON.stringify({ audio_base64: "AAAA", alignment: null }), { status: 200 })) as unknown as typeof fetch;
    const r = await synthesize("Hi there", 1, { ...CF, ELEVENLABS_API_KEY: "k" }, f, "en");
    expect(r?.provider).toBe("elevenlabs");
  });
});

describe("streaming (raw PCM): synthesizeStream", () => {
  beforeEach(() => resetTtsState());
  const pcmBody = (...parts: number[]) => new ReadableStream<Uint8Array>({ start(c) { for (const n of parts) c.enqueue(new Uint8Array(n)); c.close(); } });
  const collect = async (it: AsyncIterable<Uint8Array>) => { let n = 0, k = 0; for await (const c of it) { n += c.length; k++; } return { n, k }; };

  it("Aura: asks Workers AI for linear16 / no container / 24 kHz and passes the chunks on as they come", async () => {
    let body: Record<string, unknown> = {};
    const f = (async (_u: string, init: RequestInit) => { body = JSON.parse(String(init.body)); return new Response(pcmBody(4800, 4800, 2400), { status: 200, headers: { "content-type": "audio/mpeg" } }); }) as unknown as typeof fetch;
    const s = await synthesizeStream("Great job!", 1, CF, f, "en");
    expect(body).toMatchObject({ encoding: "linear16", container: "none", sample_rate: 24000, speaker: "asteria" });
    expect(s?.provider).toBe("aura");
    expect(s?.rate).toBe(24000);
    expect(await collect(s!.body)).toEqual({ n: 12000, k: 3 });
  });
  it("a repeated line comes from the cache (no second request, no quota)", async () => {
    let calls = 0;
    const f = (async () => { calls++; return new Response(pcmBody(4800, 4800), { status: 200 }); }) as unknown as typeof fetch;
    await collect((await synthesizeStream("Same line", 1, CF, f, "en"))!.body);
    const again = await synthesizeStream("Same line", 1, CF, f, "en");
    expect(await collect(again!.body)).toEqual({ n: 9600, k: 1 });
    expect(calls).toBe(1);
  });
  it("Aura failing before the audio falls back to the ElevenLabs stream", async () => {
    const urls: string[] = [];
    const f = (async (u: string) => { urls.push(u); return u.includes("cloudflare") ? new Response("down", { status: 500 }) : new Response(pcmBody(4800), { status: 200 }); }) as unknown as typeof fetch;
    const s = await synthesizeStream("Hi there", 1, { ...CF, ELEVENLABS_API_KEY: "k" }, f, "en");
    expect(s?.provider).toBe("elevenlabs");
    expect(urls[1]).toContain("/stream?output_format=pcm_24000");
  });
  it("ElevenLabs Dari/Pashto: the stream endpoint, the pronunciation fix-ups, and no latency hint for v4 models", async () => {
    let url = "", body: Record<string, unknown> = {};
    const f = (async (u: string, init: RequestInit) => { url = u; body = JSON.parse(String(init.body)); return new Response(pcmBody(4800), { status: 200 }); }) as unknown as typeof fetch;
    const s = await synthesizeStream("زه برفی یم", 1, { ELEVENLABS_API_KEY: "k" }, f, "ps");
    expect(s?.provider).toBe("elevenlabs");
    expect(url).toContain("/v1/text-to-speech/");
    expect(url).toContain("/stream?output_format=pcm_24000");
    expect(url).not.toContain("optimize_streaming_latency");
    expect(body).toMatchObject({ model_id: "eleven_v4_turbo", language_code: "ps" });
    expect(String(body.text)).toBe("زَ بَرفی یم");
    expect(elevenTakesLatencyHint("eleven_flash_v2_5")).toBe(true);
    expect(elevenTakesLatencyHint("eleven_v4_turbo")).toBe(false);
  });
  it("ElevenLabs quota used up: null (the device voice speaks) and the provider rests", async () => {
    const f = (async () => new Response("quota", { status: 402 })) as unknown as typeof fetch;
    expect(await synthesizeStream("سلام", 1, { ELEVENLABS_API_KEY: "k" }, f, "fa")).toBeNull();
    expect(ttsLanguages({ ELEVENLABS_API_KEY: "k" }).fa).toBe(false);
  });
  it("voices that can't stream (Google, Azure) give null so the JSON path is used", async () => {
    const f = (async () => { throw new Error("no call expected"); }) as unknown as typeof fetch;
    expect(await synthesizeStream("Hi", 1, { TUTOR_TTS_PROVIDER: "google", GOOGLE_TTS_API_KEY: "g" }, f, "en")).toBeNull();
  });
});
