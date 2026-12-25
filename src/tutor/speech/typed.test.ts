import { describe, expect, it } from "vitest";
import { createTypedInput, MAX_TYPED_CHARS } from "./typed";

describe("typed input fallback", () => {
  it("a typed line completes the waiting turn like a spoken one", async () => {
    const t = createTypedInput();
    expect(t.kind).toBe("none");
    expect(t.submit("too early")).toBe(false);
    const l = t.listen({ lang: "en-US" });
    expect(t.waiting).toBe(true);
    expect(t.submit("  I   like   tea  ")).toBe(true);
    await expect(l.result).resolves.toEqual({ text: "I like tea", confidence: null, alternatives: [] });
    expect(t.waiting).toBe(false);
  });
  it("empty text is refused; stop/abort resolve null; long text is capped", async () => {
    const t = createTypedInput();
    const l = t.listen({ lang: "en-US" });
    expect(t.submit("   ")).toBe(false);
    l.abort();
    await expect(l.result).resolves.toBeNull();
    const m = t.listen({ lang: "en-US" });
    t.submit("x".repeat(900));
    expect((await m.result)?.text.length).toBe(MAX_TYPED_CHARS);
  });
  it("a new listen ends the previous one", async () => {
    const t = createTypedInput();
    const a = t.listen({ lang: "en-US" });
    t.listen({ lang: "en-US" });
    await expect(a.result).resolves.toBeNull();
  });
});
