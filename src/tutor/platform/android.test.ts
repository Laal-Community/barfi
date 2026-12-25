// The Android speech wrapper over the BarfiVoice plugin, with the native side faked (no phone in tests).
import { beforeEach, describe, expect, it, vi } from "vitest";

type Fn = (e: unknown) => void;
const listeners = new Map<string, Set<Fn>>();
const emit = (ev: string, e?: unknown) => listeners.get(ev)?.forEach((f) => f(e));
const fake = {
  isAvailable: vi.fn(async () => ({ recognition: true, tts: true })),
  isLanguageAvailable: vi.fn(async () => ({ tts: "available" })),
  getVoices: vi.fn(async () => ({ voices: [{ name: "en-us-x-sfg-local", lang: "en-US", quality: 400, latency: 200, network: false, installed: true }] })),
  checkPermissions: vi.fn(async () => ({ microphone: "prompt-with-rationale" })),
  requestPermissions: vi.fn(async () => ({ microphone: "granted" })),
  startListening: vi.fn(),
  stopListening: vi.fn(async () => {}),
  cancelListening: vi.fn(async () => {}),
  speak: vi.fn(),
  stop: vi.fn(async () => {}),
  addListener: vi.fn(async (ev: string, f: Fn) => {
    if (!listeners.has(ev)) listeners.set(ev, new Set());
    listeners.get(ev)!.add(f);
    return { remove: async () => { listeners.get(ev)?.delete(f); } };
  }),
};
const env = { native: true, platform: "android", plugin: true };

vi.mock("@capacitor/core", () => ({
  registerPlugin: () => fake,
  Capacitor: {
    isNativePlatform: () => env.native,
    getPlatform: () => env.platform,
    isPluginAvailable: () => env.plugin,
  },
}));

const mod = await import("./android");
const { mapAndroidError, mapPermission, toRecognitionResult, nativeRecognition, nativeSynthesis, useNativeSpeech, setNativeVoice, nativeVoices, nativeLanguageAvailable, onNativeInterrupted } = mod;
const { SpeechError } = await import("../types");

function lipsyncSpy() {
  return { begin: vi.fn(), setTimeline: vi.fn(), setWords: vi.fn(), word: vi.fn(), end: vi.fn(), frame: vi.fn(), speaking: false };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  listeners.clear();
  vi.clearAllMocks();
  env.native = true; env.platform = "android"; env.plugin = true;
});

describe("platform pick", () => {
  it("uses the native speech only inside the Android app with the plugin", () => {
    expect(useNativeSpeech()).toBe(true);
    env.plugin = false; expect(useNativeSpeech()).toBe(false);
    env.plugin = true; env.native = false; expect(useNativeSpeech()).toBe(false); // the website, also Android Chrome
  });
});

describe("error and permission mapping", () => {
  it("maps SpeechRecognizer errors to the tutor's kinds", () => {
    expect(mapAndroidError("ERROR_NO_MATCH")).toBe("nothing");
    expect(mapAndroidError("ERROR_SPEECH_TIMEOUT")).toBe("nothing");
    expect(mapAndroidError("ERROR_INSUFFICIENT_PERMISSIONS")).toBe("denied");
    expect(mapAndroidError("PERMISSION_DENIED")).toBe("denied");
    expect(mapAndroidError("ERROR_NETWORK_TIMEOUT")).toBe("network");
    expect(mapAndroidError("ERROR_SERVER_DISCONNECTED")).toBe("network");
    expect(mapAndroidError("ERROR_RECOGNIZER_BUSY")).toBe("busy");
    expect(mapAndroidError("ERROR_TOO_MANY_REQUESTS")).toBe("busy");
    expect(mapAndroidError("INTERRUPTED")).toBe("interrupted");
    expect(mapAndroidError("ERROR_LANGUAGE_UNAVAILABLE")).toBe("unsupported");
    expect(mapAndroidError("UNAVAILABLE")).toBe("unsupported");
    expect(mapAndroidError("ERROR_AUDIO")).toBe("other");
    expect(mapAndroidError(undefined)).toBe("other");
  });
  it("maps Capacitor permission states", () => {
    expect(mapPermission("granted")).toBe("granted");
    expect(mapPermission("denied")).toBe("denied");
    expect(mapPermission("prompt-with-rationale")).toBe("prompt");
    expect(mapPermission(undefined)).toBe("unknown");
  });
  it("turns plugin results into the contract's shape", () => {
    expect(toRecognitionResult({ matches: [" I go school ", "I go to school", "eye go school", "a", "b"], confidences: [0.82, -1] }))
      .toEqual({ text: "I go school", confidence: 0.82, alternatives: ["I go to school", "eye go school", "a"] });
    expect(toRecognitionResult({ matches: ["hello"], confidences: [-1] })?.confidence).toBeNull();
    expect(toRecognitionResult({ matches: ["hello"], confidences: [0] })?.confidence).toBeNull();
    expect(toRecognitionResult({ matches: ["", "  "] })).toBeNull();
    expect(toRecognitionResult(null)).toBeNull();
  });
});

describe("nativeRecognition", () => {
  it("reports availability and asks for the microphone", async () => {
    expect(await nativeRecognition.available()).toBe(true);
    expect(await nativeRecognition.permission()).toBe("prompt");
    expect(await nativeRecognition.requestPermission()).toBe(true);
    fake.requestPermissions.mockRejectedValueOnce(new Error("no activity"));
    expect(await nativeRecognition.requestPermission()).toBe(false);
  });

  it("streams partial results and resolves with the final words", async () => {
    let resolve!: (v: unknown) => void;
    fake.startListening.mockImplementation(() => new Promise((r) => { resolve = r; }));
    const partials: string[] = [];
    const l = nativeRecognition.listen({ lang: "en-US", onPartial: (t) => partials.push(t) });
    await tick();
    expect(fake.startListening).toHaveBeenCalledWith({ lang: "en-US", partial: true, maxResults: 4, preferOffline: false });
    emit("partial", { text: "I go" });
    emit("partial", { text: "I go school" });
    resolve({ matches: ["I go to school"], confidences: [0.9] });
    expect(await l.result).toEqual({ text: "I go to school", confidence: 0.9, alternatives: [] });
    expect(partials).toEqual(["I go", "I go school"]);
    expect(listeners.get("partial")?.size ?? 0).toBe(0); // listener removed
  });

  it("prefers offline recognition when the phone is offline", async () => {
    const was = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
    fake.startListening.mockResolvedValue({ matches: ["hi"], confidences: [] });
    await nativeRecognition.listen({ lang: "en-GB" }).result;
    expect(fake.startListening).toHaveBeenCalledWith(expect.objectContaining({ lang: "en-GB", preferOffline: true, partial: false }));
    if (was) Object.defineProperty(globalThis, "navigator", was); else delete (globalThis as { navigator?: unknown }).navigator;
  });

  it("treats silence and interruptions as nothing heard, real failures as SpeechError", async () => {
    fake.startListening.mockRejectedValueOnce({ code: "ERROR_NO_MATCH" });
    expect(await nativeRecognition.listen({ lang: "en-US" }).result).toBeNull();
    fake.startListening.mockRejectedValueOnce({ code: "INTERRUPTED" });
    expect(await nativeRecognition.listen({ lang: "en-US" }).result).toBeNull();
    fake.startListening.mockRejectedValueOnce({ code: "ERROR_NETWORK" });
    const err = await nativeRecognition.listen({ lang: "en-US" }).result.catch((e) => e);
    expect(err).toBeInstanceOf(SpeechError);
    expect(err.kind).toBe("network");
    fake.startListening.mockRejectedValueOnce({ code: "PERMISSION_DENIED", message: "Microphone permission denied" });
    expect((await nativeRecognition.listen({ lang: "en-US" }).result.catch((e) => e)).kind).toBe("denied");
  });

  it("abort cancels natively and throws the words away; stop keeps them", async () => {
    let resolve!: (v: unknown) => void;
    fake.startListening.mockImplementation(() => new Promise((r) => { resolve = r; }));
    const a = nativeRecognition.listen({ lang: "en-US", onPartial: () => {} });
    await tick();
    a.abort();
    expect(fake.cancelListening).toHaveBeenCalled();
    resolve({ matches: ["late words"] });
    expect(await a.result).toBeNull();

    const s = nativeRecognition.listen({ lang: "en-US" });
    await tick();
    s.stop();
    expect(fake.stopListening).toHaveBeenCalled();
    resolve({ matches: ["kept words"] });
    expect((await s.result)?.text).toBe("kept words");
  });

  it("an abort before the native start never starts the mic", async () => {
    fake.startListening.mockResolvedValue({ matches: ["x"] });
    const a = nativeRecognition.listen({ lang: "en-US", onPartial: () => {} });
    a.abort();
    expect(await a.result).toBeNull();
    expect(fake.startListening).not.toHaveBeenCalled();
  });
});

describe("nativeSynthesis", () => {
  it("drives lip sync from the engine's start and word-range events", async () => {
    let resolve!: (v: unknown) => void;
    fake.speak.mockImplementation(() => new Promise((r) => { resolve = r; }));
    const lip = lipsyncSpy();
    const words: [number, number][] = [];
    const onEnd = vi.fn();
    const p = nativeSynthesis.speak("Hello there friend", { rate: 0.9, lang: "en-US", lipsync: lip, onWord: (i, n) => words.push([i, n]), onEnd });
    await tick();
    const id = (fake.speak.mock.calls[0] as unknown as [{ id: string }])[0].id;
    expect(fake.speak).toHaveBeenCalledWith({ text: "Hello there friend", lang: "en-US", rate: 0.9, pitch: 1.05, id });
    emit("ttsRange", { id: "other", start: 0, end: 5 }); // another utterance's event is ignored
    emit("ttsStart", { id });
    emit("ttsStart", { id }); // a second start (long text chunks) does not restart the plan
    emit("ttsRange", { id, start: 0, end: 5 });
    emit("ttsRange", { id, start: 6, end: 11 });
    resolve({ status: "done" });
    expect(await p).toBe("done");
    expect(lip.begin).toHaveBeenCalledTimes(1);
    expect(lip.begin.mock.calls[0][0]).toBe("Hello there friend");
    expect(lip.begin.mock.calls[0][1]).toBe(0.9);
    expect(lip.word.mock.calls).toEqual([[0, 5], [6, 5]]);
    expect(words).toEqual([[0, 5], [6, 5]]);
    expect(lip.end).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith("done");
    expect(listeners.get("ttsStart")?.size ?? 0).toBe(0);
  });

  it("passes the chosen voice and pitch, and reports stops and failures", async () => {
    setNativeVoice({ voice: "en-us-x-sfg-local", pitch: 9 });
    fake.speak.mockResolvedValueOnce({ status: "stopped" });
    const lip = lipsyncSpy();
    expect(await nativeSynthesis.speak("Hi", { rate: 1, lang: "en-US", lipsync: lip })).toBe("stopped");
    expect(fake.speak).toHaveBeenCalledWith(expect.objectContaining({ voice: "en-us-x-sfg-local", pitch: 1.5 }));
    setNativeVoice({ voice: null, pitch: 1.05 });

    fake.speak.mockRejectedValueOnce({ code: "LANGUAGE_MISSING_DATA" });
    expect(await nativeSynthesis.speak("Hi", { rate: 1, lang: "en-US", lipsync: lip })).toBe("error");
    expect(lip.end).toHaveBeenCalledTimes(2);
    expect(fake.speak.mock.calls[1][0]).not.toHaveProperty("voice");

    nativeSynthesis.stop();
    expect(fake.stop).toHaveBeenCalled();
  });

  it("exposes voices, language checks and interruptions", async () => {
    expect((await nativeVoices("en"))[0].name).toBe("en-us-x-sfg-local");
    expect(await nativeLanguageAvailable("en-US")).toBe("available");
    fake.isLanguageAvailable.mockRejectedValueOnce(new Error("x"));
    expect(await nativeLanguageAvailable("en-US")).toBe("unknown");
    const reasons: string[] = [];
    const off = onNativeInterrupted((r) => reasons.push(r));
    await tick();
    emit("interrupted", { reason: "background" });
    off();
    await tick();
    emit("interrupted", { reason: "focus" });
    expect(reasons).toEqual(["background"]);
  });
});
