import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadVoices, pickEnglishVoice, rankEnglishVoices, resetVoiceCache, scoreVoice, setPreferredVoiceName } from "./voices";
import { FakeSynth } from "./testFakes";

const V = (name: string, lang: string, localService = true) => ({ name, lang, localService });

beforeEach(() => { localStorage.clear(); resetVoiceCache(); });

describe("voice picking", () => {
  it("ranks natural / neural English voices first and ignores other languages", () => {
    const voices = [V("Microsoft Zira", "en-US"), V("Google français", "fr-FR"), V("Microsoft Ava Online (Natural) - English (United States)", "en-US", false), V("Samantha", "en-US")];
    expect(rankEnglishVoices(voices).map((v) => v.name)).toEqual(["Microsoft Ava Online (Natural) - English (United States)", "Samantha", "Microsoft Zira"]);
  });
  it("never picks novelty voices", () => {
    expect(scoreVoice(V("Zarvox", "en-US"))).toBeLessThan(0);
    expect(pickEnglishVoice([V("Zarvox", "en-US"), V("Alex", "en-US")])?.name).toBe("Alex");
  });
  it("accepts en_US style tags (Android)", () => {
    expect(pickEnglishVoice([V("en-us-x-sfg-local", "en_US")])?.name).toBe("en-us-x-sfg-local");
  });
  it("penalises network voices when asked (Android)", () => {
    const voices = [V("Google US English", "en-US", false), V("en-us-x-iol-local", "en-US", true)];
    expect(pickEnglishVoice(voices, { preferLocal: true })?.name).toBe("en-us-x-iol-local");
    expect(pickEnglishVoice(voices)?.name).toBe("Google US English");
  });
  it("keeps the learner's saved voice when the device still has it", () => {
    setPreferredVoiceName("Samantha");
    expect(pickEnglishVoice([V("Microsoft Aria Online (Natural)", "en-US"), V("Samantha", "en-US")])?.name).toBe("Samantha");
    setPreferredVoiceName("Gone Voice");
    expect(pickEnglishVoice([V("Samantha", "en-US")])?.name).toBe("Samantha");
  });
  it("returns null with no English voice", () => { expect(pickEnglishVoice([V("Anna", "de-DE")])).toBeNull(); });
});

describe("loadVoices", () => {
  it("waits for Chrome's voiceschanged", async () => {
    const s = new FakeSynth();
    const p = loadVoices(s);
    s.voices = [V("Google US English", "en-US", false)];
    s.fireVoicesChanged();
    expect((await p).length).toBe(1);
  });
  it("gives up after the timeout with an empty list and retries next time", async () => {
    vi.useFakeTimers();
    const s = new FakeSynth();
    const p = loadVoices(s, 1000);
    vi.advanceTimersByTime(1000);
    expect(await p).toEqual([]);
    s.voices = [V("Samantha", "en-US")];
    expect((await loadVoices(s)).length).toBe(1);
    vi.useRealTimers();
  });
});
