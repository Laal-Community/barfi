import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpeechError } from "../types";
import { createWebRecognition, listenWeb, mapRecognitionError } from "./recognition";
import { FakeRecognition } from "./testFakes";

const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

function env(ua = DESKTOP) {
  vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
  vi.stubGlobal("navigator", { userAgent: ua });
  vi.stubGlobal("isSecureContext", true);
}

beforeEach(() => { vi.useFakeTimers(); FakeRecognition.instances = []; FakeRecognition.throwOnStart = false; env(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("mapRecognitionError", () => {
  it("maps browser codes to the contract's kinds", () => {
    expect(mapRecognitionError("not-allowed")).toBe("denied");
    expect(mapRecognitionError("service-not-allowed")).toBe("denied");
    expect(mapRecognitionError("no-speech")).toBe("nothing");
    expect(mapRecognitionError("network")).toBe("network");
    expect(mapRecognitionError("aborted")).toBe("interrupted");
    expect(mapRecognitionError("language-not-supported")).toBe("unsupported");
    expect(mapRecognitionError("weird")).toBe("other");
  });
});

describe("listenWeb", () => {
  it("rejects unsupported when the browser has no recognition", async () => {
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    await expect(listenWeb({ lang: "en-US" }).result).rejects.toMatchObject({ kind: "unsupported" });
  });

  it("configures the engine: interim results, alternatives, continuous on desktop", () => {
    listenWeb({ lang: "en-US" });
    const r = FakeRecognition.last;
    expect(r.started).toBe(true);
    expect(r.lang).toBe("en-US");
    expect(r.interimResults).toBe(true);
    expect(r.maxAlternatives).toBe(4);
    expect(r.continuous).toBe(true);
  });

  it("uses single-shot mode on Android", () => {
    env(ANDROID);
    listenWeb({ lang: "en-US" });
    expect(FakeRecognition.last.continuous).toBe(false);
  });

  it("streams partials and ends the turn after the silence window", async () => {
    const partials: string[] = [];
    const l = listenWeb({ lang: "en-US", silenceMs: 1500, onPartial: (t) => partials.push(t) });
    const r = FakeRecognition.last;
    r.hear("I go");
    r.hear("I go to school", true, 0.8, ["I goes to school", "eye go to school"]);
    expect(partials).toEqual(["I go", "I go to school"]);
    vi.advanceTimersByTime(1499);
    expect(r.stopped).toBe(false);
    vi.advanceTimersByTime(2);
    expect(r.stopped).toBe(true);
    r.end();
    await expect(l.result).resolves.toEqual({ text: "I go to school", confidence: 0.8, alternatives: ["I goes to school", "eye go to school"] });
  });

  it("a learner's pause shorter than the window does not end the turn", async () => {
    const l = listenWeb({ lang: "en-US", silenceMs: 1500 });
    const r = FakeRecognition.last;
    r.hear("Yesterday", true);
    vi.advanceTimersByTime(1200);
    r.hear("I went to the market", true, 0.7);
    vi.advanceTimersByTime(1200);
    expect(r.stopped).toBe(false);
    vi.advanceTimersByTime(400);
    r.end();
    const out = await l.result;
    expect(out?.text).toBe("Yesterday I went to the market");
    expect(out?.confidence).toBeCloseTo(0.8);
  });

  it("restarts quietly when the engine ends early and keeps what was heard", async () => {
    const states: string[] = [];
    const l = listenWeb({ lang: "en-US", silenceMs: 1500, onState: (s) => states.push(s) });
    const first = FakeRecognition.last;
    first.hear("My name", false);
    first.end(); // Chrome dropped the session mid-sentence
    expect(FakeRecognition.instances.length).toBe(2);
    expect(states).toContain("restarting");
    const second = FakeRecognition.last;
    second.hear("is Ahmad", true);
    vi.advanceTimersByTime(1600);
    second.end();
    await expect(l.result).resolves.toMatchObject({ text: "My name is Ahmad" });
  });

  it("restarts while nothing was heard, then gives up after noSpeechMs with null", async () => {
    const l = listenWeb({ lang: "en-US", noSpeechMs: 8000, maxRestarts: 5 });
    FakeRecognition.last.error("no-speech");
    FakeRecognition.last.end();
    expect(FakeRecognition.instances.length).toBe(2);
    vi.advanceTimersByTime(8000);
    expect(FakeRecognition.last.stopped).toBe(true);
    FakeRecognition.last.end();
    await expect(l.result).resolves.toBeNull();
  });

  it("retries once on a network error, then reports it", async () => {
    const l = listenWeb({ lang: "en-US", noSpeechMs: 8000, maxMs: 100_000 });
    vi.setSystemTime(Date.now() + 9000); // past the no-speech window: only the one network retry may restart
    FakeRecognition.last.error("network");
    FakeRecognition.last.end();
    expect(FakeRecognition.instances.length).toBe(2);
    FakeRecognition.last.error("network");
    FakeRecognition.last.end();
    expect(FakeRecognition.instances.length).toBe(2);
    await expect(l.result).rejects.toMatchObject({ kind: "network" });
  });

  it("reports a network error when it cannot restart any more", async () => {
    const l = listenWeb({ lang: "en-US", maxRestarts: 0 });
    FakeRecognition.last.error("network");
    FakeRecognition.last.end();
    await expect(l.result).rejects.toMatchObject({ kind: "network" });
  });

  it("denied microphone is fatal (no restart)", async () => {
    const l = listenWeb({ lang: "en-US" });
    FakeRecognition.last.error("not-allowed");
    FakeRecognition.last.end();
    const e = await l.result.catch((x) => x);
    expect(e).toBeInstanceOf(SpeechError);
    expect(e.kind).toBe("denied");
    expect(FakeRecognition.instances.length).toBe(1);
  });

  it("stop() keeps the words, abort() throws them away", async () => {
    const a = listenWeb({ lang: "en-US" });
    FakeRecognition.last.hear("hello there", false);
    a.stop();
    expect(FakeRecognition.last.stopped).toBe(true);
    FakeRecognition.last.hear("hello there", true);
    FakeRecognition.last.end();
    await expect(a.result).resolves.toMatchObject({ text: "hello there" });

    const b = listenWeb({ lang: "en-US" });
    FakeRecognition.last.hear("never mind", true);
    b.abort();
    FakeRecognition.last.end();
    await expect(b.result).resolves.toBeNull();
  });

  it("finishes even if the engine never fires onend after stop()", async () => {
    const l = listenWeb({ lang: "en-US" });
    FakeRecognition.last.hear("thank you", true);
    l.stop();
    vi.advanceTimersByTime(1600);
    await expect(l.result).resolves.toMatchObject({ text: "thank you" });
  });

  it("hits the max length cap", async () => {
    const l = listenWeb({ lang: "en-US", maxMs: 5000, silenceMs: 10_000 });
    FakeRecognition.last.hear("I am talking and talking", false);
    vi.advanceTimersByTime(5000);
    expect(FakeRecognition.last.stopped).toBe(true);
    FakeRecognition.last.end();
    await expect(l.result).resolves.toMatchObject({ text: "I am talking and talking", confidence: null });
  });

  it("a second listen aborts the first (one microphone session)", async () => {
    const a = listenWeb({ lang: "en-US" });
    const first = FakeRecognition.last;
    listenWeb({ lang: "en-US" });
    expect(first.aborted).toBe(true);
    first.end();
    await expect(a.result).resolves.toBeNull();
  });

  it("start() throwing is reported as busy", async () => {
    FakeRecognition.throwOnStart = true;
    await expect(listenWeb({ lang: "en-US" }).result).rejects.toMatchObject({ kind: "busy" });
  });
});

describe("createWebRecognition", () => {
  it("is available only with recognition, https and not inside an Android WebView", async () => {
    expect(await createWebRecognition().available()).toBe(true);
    vi.stubGlobal("isSecureContext", false);
    expect(await createWebRecognition().available()).toBe(false);
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36" });
    expect(await createWebRecognition().available()).toBe(false);
  });
});
