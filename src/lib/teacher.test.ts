// The AI teacher client: plain JSON answers and streamed (application/x-ndjson) answers.
import { afterEach, describe, expect, it, vi } from "vitest";
import { askTeacher } from "./teacher";

const ctx = { lang: "fa" as const, course: "code", lessonsDone: 2, level: 1 };
const ndjson = (lines: unknown[]) => {
  const enc = new TextEncoder();
  let i = 0;
  return new Response(new ReadableStream<Uint8Array>({ pull(c) { if (i < lines.length) c.enqueue(enc.encode(`${JSON.stringify(lines[i++])}\n`)); else c.close(); } }),
    { status: 200, headers: { "content-type": "application/x-ndjson" } });
};
afterEach(() => vi.unstubAllGlobals());

describe("askTeacher", () => {
  it("streams the answer as it is written", async () => {
    const f = vi.fn(async () => ndjson([{ t: "متغیر " }, { t: "یک جعبه است." }, { done: true, text: "متغیر یک جعبه است." }]));
    vi.stubGlobal("fetch", f);
    const seen: string[] = [];
    expect(await askTeacher([{ role: "user", text: "متغیر چیست؟" }], ctx, (s) => seen.push(s))).toEqual({ ok: true, text: "متغیر یک جعبه است." });
    expect(seen).toEqual(["متغیر ", "متغیر یک جعبه است."]);
    expect(JSON.parse(String((f.mock.calls[0] as unknown as [string, RequestInit])[1].body)).stream).toBe(true);
  });
  it("still reads a plain JSON answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ text: "سلام" }), { status: 200, headers: { "content-type": "application/json" } })));
    expect(await askTeacher([{ role: "user", text: "سلام" }], ctx)).toEqual({ ok: true, text: "سلام" });
  });
});
