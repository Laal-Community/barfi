import { describe, expect, it } from "vitest";
import { forSpeech, RULES } from "./pronunciation";

describe("cloud voice pronunciation fix-ups", () => {
  it("Pashto زه -> زَ on whole words only", () => {
    expect(forSpeech("زه برفي یم", "ps")).toBe("زَ بَرفي یم");
    expect(forSpeech("زهره", "ps")).toBe("زهره");
    expect(forSpeech("ښه، زه!", "ps")).toBe("ښه، زَ!");
    expect(forSpeech("زه", "fa")).toBe("زه");
  });
  it("Barfi's name gets the short a in Dari and Pashto, stays as written in English", () => {
    expect(forSpeech("من برفی هستم", "fa")).toBe("من بَرفی هستم");
    expect(forSpeech("برفی‌ام", "fa")).toBe("بَرفی‌ام");
    expect(forSpeech("Hi, I'm Barfi", "en")).toBe("Hi, I'm Barfi");
  });
  it("never produces the long-a spelling", () => {
    for (const r of RULES) expect(r.to).not.toMatch(/بار[فق]/);
  });
});
