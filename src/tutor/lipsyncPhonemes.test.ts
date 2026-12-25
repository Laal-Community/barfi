// Spelling -> phonemes -> visemes, phoneme timing, and the coarticulated blend the 3D Barfi reads every frame.
import { describe, expect, it } from "vitest";
import { PHONEME_SECONDS, PHONEME_VISEMES, phonemeSpans, wordPhonemes, type Phoneme } from "./lipsyncPhonemes";
import { estimateWordSeconds, utteranceTimeline, wordTimeline, estimatedWords } from "./lipsyncVisemes";
import { blendAt, dominant, openness, LipSync } from "./lipsync";
import type { VisemeKey, VisemeWeights } from "./types";

const ph = (w: string) => wordPhonemes(w).join(" ");
const sum = (w: VisemeWeights) => Object.values(w).reduce((a, b) => a + (b ?? 0), 0);

describe("grapheme -> phoneme", () => {
  it("knows irregular common words", () => {
    expect(ph("the")).toBe("DH AH");
    expect(ph("you")).toBe("Y UW");
    expect(ph("one")).toBe("W AH N");
    expect(ph("Barfi")).toBe("B AA R F IY");
    expect(ph("You're")).toBe("Y AO R");
    expect(ph("friends")).toBe("F R EH N D Z");
    expect(ph("talks")).toBe("T AO K Z");     // dictionary stem + plural
  });
  it("applies spelling rules", () => {
    expect(ph("make")).toBe("M EY K");          // magic e
    expect(ph("time")).toBe("T AY M");
    expect(ph("home")).toBe("HH OW M");
    expect(ph("she")).toBe("SH IY");            // a short word keeps its e
    expect(ph("nation")).toBe("N AE SH AH N");  // -tion
    expect(ph("light")).toBe("L AY T");         // igh
    expect(ph("knight")).toBe("N AY T");        // silent k
    expect(ph("lamb")).toBe("L AE M");          // silent b
    expect(ph("phone")).toBe("F OW N");
    expect(ph("city")).toBe("S IH T IY");       // soft c, final y
    expect(ph("my")).toBe("M AY");
    expect(ph("think")).toBe("TH IH NG K");
    expect(ph("box")).toBe("B AA K S");
    expect(ph("2")).toBe("T UW");
    expect(ph("—")).toBe("");
  });
  it("maps every phoneme to mouth shapes and a length", () => {
    for (const p of Object.keys(PHONEME_SECONDS) as Phoneme[]) {
      expect(PHONEME_VISEMES[p]).toBeTruthy();
      expect(PHONEME_SECONDS[p]).toBeGreaterThan(0.02);
    }
  });
  it("glides through diphthongs and borrows the vowel shape for h", () => {
    expect(phonemeSpans(["AY"]).map((s) => s.v)).toEqual(["aa", "I"]);
    expect(phonemeSpans(["HH", "OW"]).map((s) => s.v)).toEqual(["O", "U"]);
    expect(phonemeSpans(["M", "B"]).map((s) => s.v)).toEqual(["PP"]); // repeats merge
  });
});

describe("timing", () => {
  it("long words and punctuation take longer; a faster rate is shorter", () => {
    expect(estimateWordSeconds("beautiful")).toBeGreaterThan(estimateWordSeconds("cat"));
    expect(estimateWordSeconds("cat.")).toBeGreaterThan(estimateWordSeconds("cat") + 0.2);
    expect(estimateWordSeconds("hello", 1.3)).toBeLessThan(estimateWordSeconds("hello", 1));
  });
  it("gives vowels more of a word than stops", () => {
    const k = wordTimeline("cat", 0, 0.3);
    expect(k.map((x) => x.v)).toEqual(["kk", "aa", "DD", "sil"]);
    expect(k[2].t - k[1].t).toBeGreaterThan(k[1].t - k[0].t);
    expect(k[k.length - 1].t).toBeLessThanOrEqual(0.3);
  });
  it("keeps the mouth moving between close words, closes it in a pause", () => {
    const keys = utteranceTimeline([{ text: "good", start: 0 }, { text: "morning.", start: 0.25 }, { text: "Ready?", start: 1.6 }]);
    const morning = keys.findIndex((k) => k.t >= 0.25);
    expect(keys.slice(0, morning).some((k) => k.v === "sil")).toBe(false);
    const pause = keys.filter((k) => k.t > 0.6 && k.t < 1.6);
    expect(pause.some((k) => k.v === "sil")).toBe(true);
  });
});

describe("coarticulated blend", () => {
  const keys: VisemeKey[] = [{ t: 0, v: "SS" }, { t: 0.09, v: "U" }, { t: 0.25, v: "nn" }, { t: 0.31, v: "PP" }, { t: 0.38, v: "aa" }, { t: 0.55, v: "sil" }];
  it("weights always sum to 1 and change smoothly", () => {
    let prev: VisemeWeights | null = null;
    for (let t = -0.2; t < 0.8; t += 0.004) {
      const w = blendAt(keys, t);
      expect(sum(w)).toBeCloseTo(1, 5);
      if (prev) {
        // no weight jumps by more than ~half in 4 ms, except the deliberately crisp lip closures
        for (const v of new Set([...Object.keys(w), ...Object.keys(prev)]) as Set<keyof VisemeWeights>) {
          expect(Math.abs((w[v] ?? 0) - (prev[v] ?? 0))).toBeLessThan(0.55);
        }
      }
      prev = w;
    }
  });
  it("is pure silence before and after", () => {
    expect(blendAt(keys, -1)).toEqual({ sil: 1 });
    expect(blendAt(keys, 2)).toEqual({ sil: 1 });
    expect(blendAt([], 0)).toEqual({ sil: 1 });
  });
  it("holds the viseme fully in the middle of a key", () => {
    expect(blendAt(keys, 0.17).U).toBeCloseTo(1);
    expect(blendAt(keys, 0.46).aa).toBeCloseTo(1);
  });
  it("closes the lips fully for p/b/m", () => {
    const w = blendAt(keys, 0.345);
    expect(w.PP).toBeGreaterThan(0.95);
  });
  it("rounds the lips ahead of a rounded vowel", () => {
    const w = blendAt(keys, 0.03);
    expect(w.SS).toBeGreaterThan(0.5);
    expect(w.U).toBeGreaterThan(0.2);
  });
  it("crossfades at a boundary", () => {
    const w = blendAt(keys, 0.38);
    expect(w.PP).toBeGreaterThan(0.2);
    expect(w.aa).toBeGreaterThan(0.2);
    expect(dominant({ aa: 0.7, E: 0.3 })).toBe("aa");
    expect(openness({ aa: 1 })).toBe(1);
    expect(openness({ sil: 1 })).toBe(0);
  });
  it("LipSync frames carry the blend, the dominant shape and the jaw", () => {
    let t = 0;
    const ls = new LipSync();
    ls.begin("Hello Barfi", 1, () => t);
    let opened = 0;
    for (t = 0; t < 1.5; t += 1 / 60) { const f = ls.frame(); expect(sum(f.weights)).toBeCloseTo(1, 5); opened = Math.max(opened, f.open); }
    expect(opened).toBeGreaterThan(0.6);
    expect(estimatedWords("Hello Barfi").length).toBe(2);
  });
});
