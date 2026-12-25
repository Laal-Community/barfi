// Grapheme -> viseme mapping and the lip sync clock.
import { describe, expect, it } from "vitest";
import { estimatedWords, utteranceTimeline, visemeAt, wordVisemes, VISEME_MOUTH } from "./lipsyncVisemes";
import { LipSync, wordIndexAt, wordsWithOffsets } from "./lipsync";
import { VISEMES } from "./types";

describe("visemes", () => {
  it("maps common words to plausible mouth shapes", () => {
    expect(wordVisemes("mom")).toEqual(["PP", "aa", "PP"]);
    expect(wordVisemes("think")).toEqual(["TH", "I", "kk"]);
    expect(wordVisemes("food")).toEqual(["FF", "U", "DD"]);
    expect(wordVisemes("she")).toEqual(["CH", "I"]);
    expect(wordVisemes("go")).toEqual(["kk", "O", "U"]);
    expect(wordVisemes("Hello!")[0]).toBe("aa");
    expect(wordVisemes("123").length).toBeGreaterThan(0);
    expect(wordVisemes("—")).toEqual([]);
  });
  it("every viseme has a mouth", () => {
    for (const v of VISEMES) expect(VISEME_MOUTH[v]).toBeTruthy();
  });
  it("builds an ordered timeline that closes the mouth at the end", () => {
    const keys = utteranceTimeline(estimatedWords("Hello, how are you today?"));
    for (let i = 1; i < keys.length; i++) expect(keys[i].t).toBeGreaterThan(keys[i - 1].t);
    expect(keys[keys.length - 1].v).toBe("sil");
    expect(visemeAt(keys, -1)).toBe("sil");
    expect(visemeAt(keys, 0.05)).not.toBe("sil");
  });
});

describe("LipSync", () => {
  it("finds the word a boundary points at", () => {
    const w = wordsWithOffsets("Hi there friend");
    expect(wordIndexAt(w, 0)).toBe(0);
    expect(wordIndexAt(w, 3)).toBe(1);
    expect(wordIndexAt(w, 12)).toBe(2);
  });
  it("follows the clock, re-anchors on boundaries and closes when done", () => {
    let t = 0;
    const ls = new LipSync();
    expect(ls.frame()).toMatchObject({ viseme: "sil", open: 0 });
    ls.begin("Barfi loves mountains", 1, () => t);
    t = 0.05;
    expect(ls.frame().viseme).not.toBe("sil");
    // the engine says word 3 starts at 2.0 s (slower than estimated): the plan moves with it
    t = 2.0; ls.word("Barfi loves ".length);
    expect(ls.timeline()[0].t).toBeCloseTo(2.0);
    t = 2.02;
    const f = ls.frame();
    expect(f.viseme).toBe("PP");
    const sum = Object.values(f.weights).reduce((a, b) => a + (b ?? 0), 0);
    expect(sum).toBeCloseTo(1);
    t = 30;
    expect(ls.frame().viseme).toBe("sil");
    ls.end();
    expect(ls.speaking).toBe(false);
  });
  it("uses exact word times when the voice provides them", () => {
    let t = 0;
    const ls = new LipSync();
    ls.begin("good morning", 1, () => t);
    ls.setWords([{ text: "good", start: 0.5 }, { text: "morning", start: 1.2 }]);
    t = 0.2; expect(ls.frame().viseme).toBe("sil");
    t = 1.21; expect(ls.frame().viseme).toBe("PP");
    ls.word(0); // ignored once exact times are known
    expect(ls.timeline()[0].t).toBeCloseTo(0.5);
  });
});
