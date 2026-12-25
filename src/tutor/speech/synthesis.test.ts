import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioControls } from "./controls";
import { clampRate, createWebSynthesis, splitForSpeech, unlockWebSpeech } from "./synthesis";
import { FakeSynth, FakeUtterance, RecordingLipSync, flush } from "./testFakes";
import { resetVoiceCache } from "./voices";

const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
let synth: FakeSynth;

function env(ua = DESKTOP) {
  synth = new FakeSynth();
  synth.voices = [
    { name: "Microsoft David - English (United States)", lang: "en-US", localService: true },
    { name: "Google US English", lang: "en-US", localService: false },
    { name: "Google Deutsch", lang: "de-DE", localService: false },
  ];
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("navigator", { userAgent: ua });
}

beforeEach(() => { vi.useFakeTimers(); resetVoiceCache(); localStorage.clear(); env(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("splitForSpeech", () => {
  it("splits at sentence ends and keeps offsets into the line", () => {
    const t = "Hello Ahmad! How are you today? Let's practise.";
    const c = splitForSpeech(t);
    expect(c.map((x) => x.text)).toEqual(["Hello Ahmad!", "How are you today?", "Let's practise."]);
    for (const x of c) expect(t.slice(x.offset, x.offset + x.text.length)).toBe(x.text);
  });
  it("breaks a very long sentence at commas or spaces under the limit", () => {
    const t = "When you talk about the past, you use the past tense, for example I went, I saw, I ate, and you add ed to regular verbs like walked and talked and played every single day";
    const c = splitForSpeech(t, 60);
    expect(c.length).toBeGreaterThan(2);
    for (const x of c) { expect(x.text.length).toBeLessThanOrEqual(60); expect(t.slice(x.offset, x.offset + x.text.length)).toBe(x.text); }
    expect(c.map((x) => x.text).join(" ")).toBe(t);
  });
  it("ignores empty input", () => { expect(splitForSpeech("   ")).toEqual([]); });
});

describe("clampRate", () => {
  it("keeps the contract range 0.6..1.3", () => {
    expect(clampRate(0.2)).toBe(0.6); expect(clampRate(2)).toBe(1.3); expect(clampRate(0.9)).toBe(0.9); expect(clampRate(NaN)).toBe(1);
  });
});

describe("createWebSynthesis", () => {
  it("speaks sentence by sentence with the best voice and drives the lip sync", async () => {
    const s = createWebSynthesis({ controls: createAudioControls(false) });
    const lip = new RecordingLipSync();
    const events: string[] = [];
    const text = "Good morning. Shall we start?";
    const p = s.speak(text, { rate: 0.9, lang: "en-US", lipsync: lip, onStart: () => events.push("start"), onWord: (i) => events.push(`w${i}`), onEnd: (o) => events.push(`end:${o}`) });
    await flush();
    expect(synth.spoken.length).toBe(1);
    const u1 = synth.spoken[0];
    expect(u1.text).toBe("Good morning.");
    expect((u1.voice as { name: string }).name).toBe("Google US English");
    expect(u1.rate).toBe(0.9);
    synth.boundary(5, 7); // "morning"
    synth.finishHead();
    expect(synth.spoken[1].text).toBe("Shall we start?");
    synth.boundary(6, 2); // "we" inside the 2nd chunk
    synth.finishHead();
    await expect(p).resolves.toBe("done");
    expect(lip.calls[0]).toEqual(["begin", text, 0.9]);
    expect(lip.calls).toContainEqual(["word", 5, 7]);
    expect(lip.calls).toContainEqual(["word", 14, undefined]);     // re-anchor at the 2nd sentence start
    expect(lip.calls).toContainEqual(["word", 20, 2]);  // 14 + 6
    expect(lip.calls[lip.calls.length - 1]).toBe("end");
    expect(events).toEqual(["start", "w5", "w20", "end:done"]);
  });

  it("prefers a local voice on Android and never runs the pause/resume keep-alive there", async () => {
    env(ANDROID);
    const s = createWebSynthesis({ controls: createAudioControls(false) });
    const p = s.speak("Hi.", { rate: 1, lang: "en-US", lipsync: new RecordingLipSync() });
    await flush();
    expect((synth.spoken[0].voice as { name: string }).name).toMatch(/David/);
    vi.advanceTimersByTime(30_000);
    expect(synth.paused).toBe(0);
    synth.finishHead();
    await p;
  });

  it("runs the Chrome keep-alive for a network voice on desktop", async () => {
    const s = createWebSynthesis({ controls: createAudioControls(false), keepAliveMs: 2000 });
    const p = s.speak("This is a line.", { rate: 1, lang: "en-US", lipsync: new RecordingLipSync() });
    await flush();
    vi.advanceTimersByTime(2000);
    expect(synth.paused).toBe(1);
    expect(synth.resumed).toBeGreaterThanOrEqual(2); // resume() before speak + keep-alive
    synth.finishHead();
    await p;
    vi.advanceTimersByTime(20_000);
    expect(synth.paused).toBe(1); // stopped with the line
  });

  it("stop() ends the line as stopped and cancels the engine", async () => {
    const s = createWebSynthesis({ controls: createAudioControls(false) });
    const lip = new RecordingLipSync();
    const p = s.speak("One. Two. Three.", { rate: 1, lang: "en-US", lipsync: lip });
    await flush();
    s.stop();
    await expect(p).resolves.toBe("stopped");
    expect(synth.cancelled).toBeGreaterThan(0);
    expect(lip.speaking).toBe(false);
  });

  it("a watchdog moves on when an utterance never ends", async () => {
    const s = createWebSynthesis({ controls: createAudioControls(false) });
    const p = s.speak("Short.", { rate: 1, lang: "en-US", lipsync: new RecordingLipSync() });
    await flush();
    vi.advanceTimersByTime(20_000);
    await expect(p).resolves.toBe("done");
  });

  it("does not hang when speech never starts (iOS without a tap)", async () => {
    synth.autoStart = false;
    const s = createWebSynthesis({ controls: createAudioControls(false) });
    const p = s.speak("Hello.", { rate: 1, lang: "en-US", lipsync: new RecordingLipSync() });
    await flush();
    vi.advanceTimersByTime(6000);
    await expect(p).resolves.toBe("error");
  });

  it("mute speaks at volume 0 (Barfi keeps moving)", async () => {
    const controls = createAudioControls(false);
    controls.setMuted(true);
    const s = createWebSynthesis({ controls });
    const p = s.speak("Hi.", { rate: 1, lang: "en-US", lipsync: new RecordingLipSync() });
    await flush();
    expect(synth.spoken[0].volume).toBe(0);
    synth.finishHead();
    await p;
  });

  it("engine errors end the line as error", async () => {
    const s = createWebSynthesis({ controls: createAudioControls(false) });
    const p = s.speak("Hi.", { rate: 1, lang: "en-US", lipsync: new RecordingLipSync() });
    await flush();
    synth.spoken[0].onerror?.({ error: "synthesis-failed" });
    await expect(p).resolves.toBe("error");
  });

  it("reports error without speechSynthesis", async () => {
    vi.stubGlobal("speechSynthesis", undefined);
    const s = createWebSynthesis();
    expect(await s.available()).toBe(false);
    await expect(s.speak("Hi.", { rate: 1, lang: "en-US", lipsync: new RecordingLipSync() })).resolves.toBe("error");
  });

  it("unlockWebSpeech speaks a silent utterance", () => {
    unlockWebSpeech();
    expect(synth.spoken[0].volume).toBe(0);
  });
});
