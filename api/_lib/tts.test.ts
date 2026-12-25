import { describe, expect, it, beforeEach } from "vitest";
import { estimateWordTimes, mp3Seconds, resetTtsState, synthesize, ttsLanguages, ttsProviderFromEnv } from "./tts";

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
