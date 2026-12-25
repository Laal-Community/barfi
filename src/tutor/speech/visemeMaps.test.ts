import { describe, expect, it } from "vitest";
import { VISEMES } from "../types";
import { AZURE_VISEME, azureTimeline, azureViseme, elevenWords, pollyMarks, POLLY_VISEME } from "./visemeMaps";

describe("cloud viseme maps", () => {
  it("covers all 22 Azure viseme IDs with valid tutor visemes", () => {
    expect(AZURE_VISEME.length).toBe(22);
    for (const v of AZURE_VISEME) expect(VISEMES).toContain(v);
    expect(azureViseme(0)).toBe("sil"); expect(azureViseme(21)).toBe("PP"); expect(azureViseme(18)).toBe("FF"); expect(azureViseme(99)).toBe("sil");
  });
  it("turns Azure events (ticks) into a sorted, merged timeline", () => {
    const keys = azureTimeline([{ visemeId: 21, audioOffset: 1_000_000 }, { visemeId: 0, audioOffset: 0 }, { visemeId: 21, audioOffset: 1_500_000 }, { visemeId: 1, offsetMs: 200 }]);
    expect(keys).toEqual([{ t: 0, v: "sil" }, { t: 0.1, v: "PP" }, { t: 0.2, v: "aa" }]);
  });
  it("reads Polly NDJSON speech marks", () => {
    const nd = ['{"time":0,"type":"word","start":0,"end":5,"value":"Hello"}', '{"time":0,"type":"viseme","value":"k"}', '{"time":120,"type":"viseme","value":"E"}', 'garbage', '{"time":300,"type":"viseme","value":"sil"}'].join("\n");
    const r = pollyMarks(nd);
    expect(r.words).toEqual([{ text: "Hello", start: 0 }]);
    expect(r.visemes).toEqual([{ t: 0, v: "kk" }, { t: 0.12, v: "E" }, { t: 0.3, v: "sil" }]);
    for (const v of Object.values(POLLY_VISEME)) expect(VISEMES).toContain(v);
  });
  it("groups ElevenLabs character alignment into words", () => {
    const chars = "Hi you".split("");
    const st = chars.map((_, i) => i * 0.1), en = chars.map((_, i) => i * 0.1 + 0.1);
    const w = elevenWords({ characters: chars, character_start_times_seconds: st, character_end_times_seconds: en });
    expect(w.map((x) => x.text)).toEqual(["Hi", "you"]);
    expect(w[0].start).toBeCloseTo(0); expect(w[0].dur).toBeCloseTo(0.2);
    expect(w[1].start).toBeCloseTo(0.3); expect(w[1].dur).toBeCloseTo(0.3);
  });
});
