import { describe, expect, it } from "vitest";
import { forSpeech, wordForSpeech } from "./pronunciation";
import data from "./pronunciation.json" with { type: "json" };

const ps = (w: string) => wordForSpeech(w, "ps");
const fa = (w: string) => wordForSpeech(w, "fa");

describe("cloud voice pronunciation: final vowel ه", () => {
  it("Pashto words whose final ه only marks a vowel get a zabar instead", () => {
    expect(ps("زه")).toBe("زَ");
    expect(ps("ده")).toBe("دَ");
    expect(ps("ته")).toBe("تَ");
    expect(ps("مننه")).toBe("مننَ");
    expect(ps("ښه")).toBe("ښَ");
    expect(ps("کله")).toBe("کلَ");
    expect(ps("څه")).toBe("څَ");
    expect(ps("ورته")).toBe("ورتَ");
    expect(ps("مه")).toBe("مَ"); // Pashto "don't" is ma
  });
  it("Dari words too", () => {
    expect(fa("خانه")).toBe("خانَ");
    expect(fa("نامه")).toBe("نامَ");
    expect(fa("بچه")).toBe("بچَ");
    expect(fa("همه")).toBe("همَ");
    expect(fa("جمله")).toBe("جملَ");
  });
  it("keeps a real /h/", () => {
    for (const w of ["شاه", "ماه", "کوه", "ګناه", "گناه", "راه", "الله", "پادشاه", "توجه"]) { expect(ps(w)).toBe(w); expect(fa(w)).toBe(w); }
    expect(fa("توجیه")).toBe("توجیه"); // ends in یه
    expect(fa("کوه")).toBe("کوه");
  });
  it("leaves words not ending in ه, words with suffixes after ZWNJ handled per word, and Latin text", () => {
    expect(fa("کتاب")).toBe("کتاب");
    expect(forSpeech("خانه‌ها", "fa")).toBe("خانَ‌ها");
    expect(forSpeech("I love Barfi", "fa")).toBe("I love Barfi");
    expect(forSpeech("زه هم", "en")).toBe("زه هم");
  });
  it("language-specific words: Dari که/چه with zer, Pashto که with zabar, Pashto وه is wa, ezafe left alone", () => {
    expect(fa("که")).toBe("کِه");
    expect(fa("چه")).toBe("چِه");
    expect(ps("که")).toBe("کَ");
    expect(ps("وه")).toBe("وَ");
    expect(fa("جملهٔ")).toBe("جملهٔ");
  });
  it("does not double a zabar that is already there", () => {
    expect(ps("زَه")).toBe("زَ");
  });
});

describe("cloud voice pronunciation: overrides", () => {
  it("Barfi is بَرفی (short a) in Dari and Pashto, Barfi in English", () => {
    expect(forSpeech("من برفی هستم.", "fa")).toBe("من بَرفی هستم.");
    expect(forSpeech("زه برفي یم", "ps")).toBe("زَ بَرفي یم");
    expect(forSpeech("Hi, I'm Barfi", "en")).toBe("Hi, I'm Barfi");
  });
  it("every override and exception is a real word and none spells the name with a long a", () => {
    const all = JSON.stringify(data.overrides);
    expect(all).not.toMatch(/\u0628\u0627\u0631\u0641/);
    for (const list of Object.values(data.keepFinalHeh)) for (const w of list) expect(w.length).toBeGreaterThan(1);
  });
  it("sentences", () => {
    expect(forSpeech("ښه، زه ډېر خوشحاله یم!", "ps")).toBe("ښَ، زَ ډېر خوشحالَ یم!");
    expect(forSpeech("این جمله را دوباره بگو.", "fa")).toBe("این جملَ را دوبارَ بگو.");
  });
});
