import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SpeakOptions, SpeakOutcome, SpeechRecognitionService, SpeechSynthesisService, TutorConversationService } from "../types";
import type { CloudSynthesis } from "./cloud";
import { createAudioControls } from "./controls";
import { selectSpeech, withFallback } from "./select";
import { FakeAudio, RecordingLipSync } from "./testFakes";

const rec = (kind: "web" | "android", ok = true): SpeechRecognitionService => ({ kind, available: async () => ok, permission: async () => "granted", requestPermission: async () => true, listen: vi.fn() as never });
function syn(kind: SpeechSynthesisService["kind"], outcome: SpeakOutcome = "done", ok = true) {
  const spoken: string[] = [];
  const s: SpeechSynthesisService & { spoken: string[] } = { kind, spoken, available: async () => ok, speak: async (t, o) => { spoken.push(t); o.onEnd?.(outcome); return outcome; }, stop: vi.fn() };
  return s;
}
function cloud(outcomes: SpeakOutcome[]): CloudSynthesis & { spoken: string[]; replays: number } {
  const spoken: string[] = []; let last: string | null = null; let i = 0;
  const c = { kind: "cloud" as const, spoken, replays: 0, get lastText() { return last; }, available: async () => true,
    speak: async (t: string, o: SpeakOptions) => { spoken.push(t); const out = outcomes[Math.min(i++, outcomes.length - 1)]; if (out !== "error") last = t; o.onEnd?.(out); return out; },
    replay: async () => { c.replays++; return "done" as SpeakOutcome; }, stop: vi.fn() };
  return c;
}
const opts = (onEnd?: (o: SpeakOutcome) => void): SpeakOptions => ({ rate: 1, lang: "en-US", lipsync: new RecordingLipSync(), onEnd });
const api = { tts: vi.fn() } as unknown as TutorConversationService;

beforeEach(() => { vi.stubGlobal("Audio", FakeAudio); vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 Chrome/131.0" }); });
afterEach(() => vi.unstubAllGlobals());

describe("withFallback", () => {
  it("uses the cloud voice and reports its end once", async () => {
    const c = cloud(["done"]), d = syn("web");
    const ends: SpeakOutcome[] = [];
    expect(await withFallback(c, d).speak("Hi", opts((o) => ends.push(o)))).toBe("done");
    expect(c.spoken).toEqual(["Hi"]); expect(d.spoken).toEqual([]); expect(ends).toEqual(["done"]);
  });
  it("a failed cloud line is spoken by the device voice; two failures stay on the device", async () => {
    const c = cloud(["error"]), d = syn("web");
    const v = withFallback(c, d);
    const ends: SpeakOutcome[] = [];
    expect(await v.speak("One", opts((o) => ends.push(o)))).toBe("done");
    expect(ends).toEqual(["done"]); // not "error" then "done"
    await v.speak("Two", opts());
    await v.speak("Three", opts());
    expect(c.spoken).toEqual(["One", "Two"]);
    expect(d.spoken).toEqual(["One", "Two", "Three"]);
    expect(v.lastEngine).toBe("web");
  });
  it("replay: cloud replays its cached audio, the device speaks the line again", async () => {
    const c = cloud(["done"]), d = syn("android");
    const v = withFallback(c, d);
    await v.speak("Listen", opts());
    await v.replay(opts());
    expect(c.replays).toBe(1);
    const dv = withFallback(null, d);
    expect(await dv.replay(opts())).toBe("error");
    await dv.speak("Again", opts());
    await dv.replay(opts());
    expect(d.spoken).toEqual(["Again", "Again"]);
  });
  it("stop() stops both", () => {
    const c = cloud(["done"]), d = syn("web");
    withFallback(c, d).stop();
    expect(c.stop).toHaveBeenCalled(); expect(d.stop).toHaveBeenCalled();
  });
});

describe("selectSpeech", () => {
  it("website with speech: voice input, device voice", async () => {
    const s = await selectSpeech({ native: false, web: { recognition: rec("web"), synthesis: syn("web") }, controls: createAudioControls(false) });
    expect(s.platform).toBe("web"); expect(s.inputMode).toBe("voice"); expect(s.recognition.kind).toBe("web"); expect(s.voiceMode).toBe("device");
  });
  it("website without recognition (Firefox): typed input", async () => {
    const s = await selectSpeech({ native: false, web: { recognition: rec("web", false), synthesis: syn("web") } });
    expect(s.inputMode).toBe("typed"); expect(s.recognition).toBe(s.typed);
  });
  it("cloud voice when the server offers one and the learner did not turn it off", async () => {
    const on = await selectSpeech({ native: false, web: { recognition: rec("web"), synthesis: syn("web") }, cloudAvailable: true, api, token: () => "t" });
    expect(on.voiceMode).toBe("cloud");
    const off = await selectSpeech({ native: false, web: { recognition: rec("web"), synthesis: syn("web") }, cloudAvailable: true, preferCloud: false, api, token: () => "t" });
    expect(off.voiceMode).toBe("device");
  });
  it("no voice at all: transcript only", async () => {
    const s = await selectSpeech({ native: false, web: { recognition: rec("web"), synthesis: syn("web", "done", false) } });
    expect(s.voiceMode).toBe("none");
    expect(await s.voice.speak("x", opts())).toBe("error");
  });
  it("Android app: the native plugin, never Web Speech", async () => {
    const webRec = rec("web");
    const s = await selectSpeech({ native: true, web: { recognition: webRec }, loadNative: async () => ({ nativeRecognition: rec("android"), nativeSynthesis: syn("android") }) });
    expect(s.platform).toBe("android"); expect(s.recognition.kind).toBe("android"); expect(s.voiceMode).toBe("device");
  });
  it("Android build without the plugin: typed input, no crash", async () => {
    const s = await selectSpeech({ native: true, loadNative: async () => { throw new Error("plugin not implemented"); } });
    expect(s.inputMode).toBe("typed"); expect(s.voiceMode).toBe("none");
  });
});
