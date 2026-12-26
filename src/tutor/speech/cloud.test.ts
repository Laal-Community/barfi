import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Api, AudioPlaybackService, SpeakOutcome, TutorConversationService } from "../types";
import { base64ToBytes, cloudSynthesis, parseCloudTts, MAX_TTS_CHARS } from "./cloud";
import { RecordingLipSync } from "./testFakes";

class FakePlayer implements AudioPlaybackService {
  srcs: string[] = []; pos = 0; stopped = 0;
  private resolve: ((o: SpeakOutcome) => void) | null = null;
  play(src: string) { this.srcs.push(src); return new Promise<SpeakOutcome>((r) => { this.resolve = r; }); }
  position() { return this.pos; }
  started() { return Promise.resolve(); }
  stop() { this.stopped++; this.resolve?.("stopped"); this.resolve = null; }
  end(o: SpeakOutcome = "done") { this.resolve?.(o); this.resolve = null; }
}

const AUDIO = btoa("ID3fakeaudio");
function api(answer: Api<unknown>): TutorConversationService & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    status: vi.fn(), start: vi.fn(), turn: vi.fn(), review: vi.fn(),
    tts: async (i: unknown) => { calls.push(i); return answer as Api<{ mime: string; audio: string; words: null }>; },
  } as unknown as TutorConversationService & { calls: unknown[] };
}
const until = async (f: () => boolean) => { for (let i = 0; i < 50 && !f(); i++) await Promise.resolve(); };

beforeEach(() => { vi.stubGlobal("URL", { createObjectURL: () => "blob:cloud-1", revokeObjectURL: vi.fn() }); });
afterEach(() => vi.unstubAllGlobals());

describe("parseCloudTts", () => {
  it("accepts audio with words and visemes and drops malformed timings", () => {
    const r = parseCloudTts({ mime: "audio/mpeg", audio: AUDIO, words: [{ text: "Hi", start: 0.1 }, { text: 3, start: 1 }, { text: "there", start: -1 }], visemes: [{ t: 0.3, v: "aa" }, { t: 0.1, v: "PP" }, { t: 0.2, v: "nope" }], provider: "azure" });
    expect(r?.words).toEqual([{ text: "Hi", start: 0.1 }]);
    expect(r?.visemes).toEqual([{ t: 0.1, v: "PP" }, { t: 0.3, v: "aa" }]);
    expect(r?.provider).toBe("azure");
  });
  it("rejects answers without audio", () => {
    expect(parseCloudTts({ mime: "audio/mpeg" })).toBeNull();
    expect(parseCloudTts({ mime: "text/html", audio: "x" })).toBeNull();
    expect(parseCloudTts(null)).toBeNull();
  });
  it("decodes base64", () => { expect(Array.from(base64ToBytes(btoa("AB")))).toEqual([65, 66]); });
});

describe("cloudSynthesis", () => {
  it("plays the server audio and uses the viseme timeline on the audio clock", async () => {
    const player = new FakePlayer();
    const a = api({ ok: true, value: { mime: "audio/mpeg", audio: AUDIO, words: [{ text: "Hello", start: 0 }], visemes: [{ t: 0, v: "aa" }, { t: 0.2, v: "nn" }] } });
    const s = cloudSynthesis(a, () => "tok", player);
    const lip = new RecordingLipSync();
    const out = s.speak("Hello", { rate: 2, lang: "en-US", lipsync: lip });
    await until(() => player.srcs.length > 0);
    expect(a.calls[0]).toEqual({ token: "tok", text: "Hello", rate: 1.3 });
    await until(() => lip.calls.length >= 2);
    expect(lip.calls[0]).toEqual(["begin", "Hello", 1.3]);
    expect(lip.calls[1]).toEqual(["timeline", 2]); // visemes win over words
    player.pos = 0.42;
    expect(lip.clock?.()).toBe(0.42);
    player.end();
    await expect(out).resolves.toBe("done");
    expect(lip.calls[lip.calls.length - 1]).toBe("end");
  });
  it("falls back to word times when there are no visemes", async () => {
    const player = new FakePlayer();
    const s = cloudSynthesis(api({ ok: true, value: { mime: "audio/mpeg", audio: AUDIO, words: [{ text: "Hi", start: 0 }] } }), () => "tok", player);
    const lip = new RecordingLipSync();
    const out = s.speak("Hi", { rate: 1, lang: "en-US", lipsync: lip });
    await until(() => lip.calls.length >= 2);
    expect(lip.calls[1]).toEqual(["words", 1]);
    player.end(); await out;
  });
  it("replays from the cached audio without a second request", async () => {
    const player = new FakePlayer();
    const a = api({ ok: true, value: { mime: "audio/mpeg", audio: AUDIO, words: null } });
    const s = cloudSynthesis(a, () => "tok", player);
    const first = s.speak("Again please", { rate: 1, lang: "en-US", lipsync: new RecordingLipSync() });
    await until(() => player.srcs.length > 0); player.end(); await first;
    const again = s.replay(new RecordingLipSync());
    await until(() => player.srcs.length > 1);
    expect(player.srcs).toEqual(["blob:cloud-1", "blob:cloud-1"]);
    expect(a.calls.length).toBe(1);
    player.end();
    await expect(again).resolves.toBe("done");
  });
  it("errors without a token, on a server problem, and truncates very long lines", async () => {
    const lip = new RecordingLipSync();
    expect(await cloudSynthesis(api({ ok: true, value: {} }), () => null, new FakePlayer()).speak("x", { rate: 1, lang: "en-US", lipsync: lip })).toBe("error");
    expect(await cloudSynthesis(api({ ok: false, problem: "unavailable" }), () => "t", new FakePlayer()).speak("x", { rate: 1, lang: "en-US", lipsync: lip })).toBe("error");
    const a = api({ ok: false, problem: "rate-limited" });
    await cloudSynthesis(a, () => "t", new FakePlayer()).speak("a".repeat(2000), { rate: 1, lang: "en-US", lipsync: lip });
    expect((a.calls[0] as { text: string }).text.length).toBe(MAX_TTS_CHARS);
  });
  it("stop() during playback resolves stopped", async () => {
    const player = new FakePlayer();
    const s = cloudSynthesis(api({ ok: true, value: { mime: "audio/mpeg", audio: AUDIO, words: null } }), () => "tok", player);
    const out = s.speak("Hello", { rate: 1, lang: "en-US", lipsync: new RecordingLipSync() });
    await until(() => player.srcs.length > 0);
    s.stop();
    await expect(out).resolves.toBe("stopped");
  });
});
