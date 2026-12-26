import { describe, expect, it } from "vitest";
import { LipSync } from "../lipsync";
import type { Api, TtsStream } from "../types";
import { PcmDecoder, createStreamVoice, splitForSpeech, type StreamFetch, type StreamPlayer } from "./stream";

describe("splitForSpeech", () => {
  it("cuts the first sentence off so it can be voiced first", () => {
    expect(splitForSpeech("Great job! You said that very clearly. Now tell me about breakfast.")).toEqual(["Great job!", "You said that very clearly. Now tell me about breakfast."]);
  });
  it("keeps one piece for a short line, a single sentence, or a tiny tail", () => {
    expect(splitForSpeech("Hello there, how are you today")).toEqual(["Hello there, how are you today"]);
    expect(splitForSpeech("Very good. Yes!")).toEqual(["Very good. Yes!"]);
    expect(splitForSpeech("")).toEqual([]);
  });
  it("skips a too-short first sentence and abbreviations; splits Dari/Pashto on ؟ and .", () => {
    expect(splitForSpeech("Hi! I am Barfi, your English friend. What is your name?")).toEqual(["Hi! I am Barfi, your English friend.", "What is your name?"]);
    expect(splitForSpeech("Mr. Khan is a teacher. He teaches English every day.")).toEqual(["Mr. Khan is a teacher.", "He teaches English every day."]);
    expect(splitForSpeech("خوب گفتی؟ حالا یک جمله کامل بگو لطفا.")).toEqual(["خوب گفتی؟", "حالا یک جمله کامل بگو لطفا."]);
  });
});

describe("PcmDecoder", () => {
  it("decodes 16-bit little-endian samples across chunk boundaries (odd byte carried over)", () => {
    const d = new PcmDecoder();
    const a = d.push(new Uint8Array([0x00, 0x40, 0x00])); // 0x4000 = 0.5, then half a sample
    const b = d.push(new Uint8Array([0xc0]));               // 0xc000 = -0.5
    expect(Array.from(a)).toEqual([0.5]);
    expect(Array.from(b)).toEqual([-0.5]);
  });
});

/** A fake Web Audio player on a virtual clock that sleep() advances. */
function rig(script: Record<string, { delayMs?: number; chunks?: number[]; fail?: string }>) {
  let t = 0, next = 0;
  const scheduled: { at: number; len: number }[] = [];
  const player: StreamPlayer = {
    enqueue(x, rate) { const at = Math.max(t + 0.04, next); next = at + x.length / rate; scheduled.push({ at, len: x.length }); return at; },
    clock: () => t, endsAt: () => next, flush() { next = 0; }, setMuted() {}, close() {},
  };
  const tick = () => new Promise<void>((r) => setTimeout(r, 0));
  const sleep = async (ms: number) => { t += ms / 1000; await tick(); };
  const asked: string[] = [];
  const fetch: StreamFetch = async (p, signal) => {
    asked.push(`${p.lang}:${p.text}`);
    const s = script[p.text] ?? { chunks: [9600] };
    if (s.fail) return { ok: false, problem: s.fail } as Api<TtsStream>;
    const chunks = s.chunks ?? [9600];
    async function* gen() { for (const n of chunks) { if (signal.aborted) return; await tick(); yield new Uint8Array(n); } }
    return { ok: true, value: { kind: "pcm", rate: 24000, provider: "aura", chunks: gen() } };
  };
  const audible: number[] = [];
  const later = (f: () => void, ms: number) => { audible.push(ms); f(); };
  const lipsync = new LipSync();
  const voice = createStreamVoice({ fetch, player, lipsync, sleep, later });
  return { voice, scheduled, asked, audible, lipsync, now: () => t };
}

describe("createStreamVoice", () => {
  it("starts on the first sentence's audio, fetches the rest at once, and plays the explanation after a breath", async () => {
    const r = rig({});
    let shownAt = -1;
    const out = await r.voice.speak([{ text: "Great job! You said that very clearly, well done.", lang: "en" }, { text: "آفرین، خیلی خوب.", lang: "fa" }], { onAudible: () => { shownAt = r.scheduled.length; } });
    expect(out).toMatchObject({ outcome: "done", played: [true, true], problems: [null, null] });
    expect(r.asked).toEqual(["en:Great job!", "en:You said that very clearly, well done.", "fa:آفرین، خیلی خوب."]);
    expect(shownAt).toBe(1);                       // the text appears with the first scheduled sound
    expect(r.audible[0]).toBeCloseTo(40, 0);       // ...when it is heard (40 ms scheduling lead)
    // gapless in order: each block starts where the previous ended
    for (let i = 1; i < r.scheduled.length; i++) expect(r.scheduled[i].at).toBeGreaterThanOrEqual(r.scheduled[i - 1].at);
    expect(r.voice.canReplay("Great job! You said that very clearly, well done.")).toBe(true);
  });
  it("drives the shared LipSync while it plays and closes the mouth after", async () => {
    const r = rig({ "Hello there my friend": { chunks: [24000, 24000] } });
    let speaking = false;
    const p = r.voice.speak([{ text: "Hello there my friend", lang: "en" }], { onAudible: () => { speaking = r.lipsync.speaking; } });
    await p;
    expect(speaking).toBe(true);
    expect(r.lipsync.speaking).toBe(false);
  });
  it("English that can't be voiced at all -> error (the device voice speaks instead)", async () => {
    const r = rig({ "Hello there my friend": { fail: "unavailable" } });
    const out = await r.voice.speak([{ text: "Hello there my friend", lang: "en" }], {});
    expect(out).toMatchObject({ outcome: "error", problems: ["unavailable"] });
  });
  it("a missing Dari voice only skips the explanation", async () => {
    const r = rig({ "سلام دوست من": { fail: "unavailable" } });
    const out = await r.voice.speak([{ text: "Hello there my friend", lang: "en" }, { text: "سلام دوست من", lang: "fa" }], {});
    expect(out).toMatchObject({ outcome: "done", played: [true, false], problems: [null, "unavailable"] });
  });
  it("stop() ends the line at once", async () => {
    const r = rig({ "Hello there my friend": { chunks: [9600, 9600, 9600, 9600] } });
    const p = r.voice.speak([{ text: "Hello there my friend", lang: "en" }], {});
    r.voice.stop();
    expect((await p).outcome).toBe("stopped");
  });
  it("replays the last line from memory without a request", async () => {
    const r = rig({});
    await r.voice.speak([{ text: "Hello there my friend", lang: "en" }], {});
    const n = r.asked.length;
    expect(await r.voice.replay()).toBe("done");
    expect(r.asked.length).toBe(n);
  });
  it("decodes an encoded (MP3) answer when the voice could not stream", async () => {
    let decoded = 0;
    const player: StreamPlayer = {
      enqueue: () => 0.04, clock: () => 1, endsAt: () => 0, flush() {}, setMuted() {}, close() {},
      decode: async () => { decoded++; return { x: new Float32Array(2400), rate: 24000 }; },
    };
    const fetch: StreamFetch = async () => ({ ok: true, value: { kind: "encoded", mime: "audio/mpeg", audio: "AAAA", words: null } });
    const v = createStreamVoice({ fetch, player, lipsync: new LipSync(), sleep: async () => {}, later: (f) => f() });
    expect((await v.speak([{ text: "Hello there my friend", lang: "en" }], {})).outcome).toBe("done");
    expect(decoded).toBe(1);
  });
});
