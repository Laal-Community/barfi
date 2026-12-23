// The German voice check: Android asks the phone's text-to-speech engine (de-DE supported and a German voice listed),
// the website asks the browser; the prompt shows only when the voice is missing, never once it was found, and after
// "Later" at most once a day.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = { on: false };
const tts = {
  isLanguageSupported: vi.fn(async () => ({ supported: true })),
  getSupportedVoices: vi.fn(async () => ({ voices: [{ voiceURI: "de", name: "Deutsch", lang: "de-DE" }] as { voiceURI: string; name: string; lang: string }[] })),
  openInstall: vi.fn(async () => {}),
};
vi.mock("./platform", () => ({ isNative: () => native.on }));
vi.mock("@capacitor-community/text-to-speech", () => ({ TextToSpeech: tts }));

import { hasGermanVoice, markVoiceInstalled, markVoiceLater, openVoiceInstall, readVoiceState, shouldPromptVoice, writeVoiceState } from "./germanVoice";

describe("is there a German voice?", () => {
  beforeEach(() => { native.on = false; vi.clearAllMocks(); });
  afterEach(() => { delete (globalThis as { speechSynthesis?: unknown }).speechSynthesis; delete (globalThis as { window?: unknown }).window; });

  it("Android: yes only when the engine supports de-DE and lists a German voice", async () => {
    native.on = true;
    expect(await hasGermanVoice()).toBe(true);
    expect(tts.isLanguageSupported).toHaveBeenCalledWith({ lang: "de-DE" });
    tts.getSupportedVoices.mockResolvedValueOnce({ voices: [{ voiceURI: "en", name: "English", lang: "en-US" }] });
    expect(await hasGermanVoice()).toBe(false);
    tts.isLanguageSupported.mockResolvedValueOnce({ supported: false });
    expect(await hasGermanVoice()).toBe(false);
    tts.getSupportedVoices.mockResolvedValueOnce({ voices: [{ voiceURI: "x", name: "Deutsch", lang: "de_AT" }] });
    expect(await hasGermanVoice()).toBe(true);
  });
  it("Android: reads the voices fresh each time, so a pack installed meanwhile is found", async () => {
    native.on = true;
    tts.getSupportedVoices.mockResolvedValueOnce({ voices: [] });
    expect(await hasGermanVoice()).toBe(false);
    expect(await hasGermanVoice()).toBe(true);
    expect(tts.getSupportedVoices).toHaveBeenCalledTimes(2);
  });
  it("Android: Install opens the phone's own voice download", async () => {
    native.on = true;
    await openVoiceInstall();
    expect(tts.openInstall).toHaveBeenCalledTimes(1);
    native.on = false;
    await openVoiceInstall();
    expect(tts.openInstall).toHaveBeenCalledTimes(1); // the website only explains
  });
  it("web: asks the browser's voices; unknown where the browser cannot speak", async () => {
    expect(await hasGermanVoice()).toBeNull();
    const voices = [{ voiceURI: "g", name: "Google Deutsch", lang: "de-DE", localService: false }];
    const synth = { getVoices: () => voices, addEventListener() {}, removeEventListener() {} };
    (globalThis as { window?: unknown }).window = globalThis;
    (globalThis as { speechSynthesis?: unknown }).speechSynthesis = synth;
    expect(await hasGermanVoice()).toBe(true);
    voices.splice(0, 1, { voiceURI: "e", name: "English", lang: "en-US", localService: true });
    expect(await hasGermanVoice()).toBe(false);
  });
});

describe("when the prompt shows", () => {
  beforeEach(() => localStorage.clear());
  it("only when the voice is missing (not when it is there or unknown)", () => {
    expect(shouldPromptVoice(false, {}, "2026-12-23")).toBe(true);
    expect(shouldPromptVoice(true, {}, "2026-12-23")).toBe(false);
    expect(shouldPromptVoice(null, {}, "2026-12-23")).toBe(false);
  });
  it("never again once a German voice was found", () => {
    markVoiceInstalled();
    expect(readVoiceState().installed).toBe(true);
    expect(shouldPromptVoice(false, readVoiceState(), "2026-12-30")).toBe(false);
  });
  it("after Later: not again that day, again the next day", () => {
    markVoiceLater("2026-12-23");
    expect(shouldPromptVoice(false, readVoiceState(), "2026-12-23")).toBe(false);
    expect(shouldPromptVoice(false, readVoiceState(), "2026-12-24")).toBe(true);
  });
  it("reads a broken saved state as nothing saved", () => {
    localStorage.setItem("barfi-de-voice", "{oops");
    expect(readVoiceState()).toEqual({});
    writeVoiceState({ later: "2026-12-23" });
    expect(readVoiceState()).toEqual({ installed: false, later: "2026-12-23" });
  });
});
