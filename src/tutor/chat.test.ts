// Text Barfi on the device: the chat is kept only in this device's localStorage (last 100), can be cleared, and the
// client maps server answers (busy, too long, offline) to the screen's messages.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { askBarfi, clearChat, formatReply, loadChat, loadSuperUi, saveChat, saveSuperUi, MAX_SAVED, type ChatMsg } from "./chat";

const res = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const deps = (r: () => Response | Promise<Response>, online = true) => ({ url: "/api/tutor", fetch: vi.fn(async () => r()) as unknown as typeof fetch, online: () => online });

beforeEach(() => localStorage.clear());

describe("device storage", () => {
  it("keeps the last 100 messages and clears them", () => {
    const msgs: ChatMsg[] = Array.from({ length: 130 }, (_, i) => ({ id: String(i), role: i % 2 ? "barfi" : "user", text: `t${i}` }));
    saveChat(msgs);
    const back = loadChat();
    expect(back).toHaveLength(MAX_SAVED);
    expect(back[0].text).toBe("t30");
    clearChat();
    expect(loadChat()).toEqual([]);
  });
  it("tab and language settings default to Call Barfi and the app language", () => {
    expect(loadSuperUi()).toEqual({ tab: "call", chatLang: null });
    saveSuperUi({ tab: "text", chatLang: "en" });
    expect(loadSuperUi()).toEqual({ tab: "text", chatLang: "en" });
  });
});

describe("askBarfi", () => {
  it("posts action chat with the last 10 messages and returns the reply", async () => {
    const d = deps(() => res({ reply: "Hi!" }));
    const hist = Array.from({ length: 13 }, (_, i) => ({ role: (i % 2 ? "barfi" : "user") as "user" | "barfi", text: `m${i}` }));
    expect(await askBarfi("en", hist, d)).toEqual({ ok: true, reply: "Hi!" });
    const body = JSON.parse((d.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][1].body as string);
    expect(body).toMatchObject({ action: "chat", lang: "en" });
    expect(body.messages).toHaveLength(10);
    expect(body.messages.at(-1).text).toBe("m12");
  });
  it("busy, too long and offline", async () => {
    const u = [{ role: "user" as const, text: "hi" }];
    expect(await askBarfi("fa", u, deps(() => res({ error: "busy" }, 429)))).toEqual({ ok: false, problem: "busy" });
    expect(await askBarfi("fa", u, deps(() => res({ error: "too-long" }, 400)))).toEqual({ ok: false, problem: "too-long" });
    expect(await askBarfi("fa", [{ role: "user", text: "x".repeat(900) }], deps(() => res({})))).toEqual({ ok: false, problem: "too-long" });
    expect(await askBarfi("fa", u, deps(() => res({}), false))).toEqual({ ok: false, problem: "offline" });
  });
});

describe("formatReply", () => {
  it("bold and list lines as text runs, HTML stays text", () => {
    expect(formatReply("**Apple** = سیب\n- one\n2. <b>two</b>")).toEqual([
      { kind: "p", spans: [{ text: "Apple", bold: true }, { text: " = سیب", bold: false }] },
      { kind: "li", marker: "•", spans: [{ text: "one", bold: false }] },
      { kind: "li", marker: "2.", spans: [{ text: "<b>two</b>", bold: false }] },
    ]);
  });
});

describe("askBarfi streaming", () => {
  const ndjson = (lines: unknown[]) => {
    const enc = new TextEncoder();
    let i = 0;
    return new Response(new ReadableStream<Uint8Array>({
      pull(ctl) { if (i < lines.length) ctl.enqueue(enc.encode(`${JSON.stringify(lines[i++])}\n`)); else ctl.close(); },
    }), { status: 200, headers: { "content-type": "application/x-ndjson; charset=utf-8" } });
  };
  const u = [{ role: "user" as const, text: "حلقه for چیست؟" }];
  it("asks for a stream and shows the text as it grows; the final cleaned reply wins", async () => {
    const d = deps(() => ndjson([{ t: "حلقه " }, { t: "for <b>" }, { done: true, reply: "حلقه for", quota: null }]));
    const seen: string[] = [];
    expect(await askBarfi("fa", u, d, (s) => seen.push(s))).toEqual({ ok: true, reply: "حلقه for" });
    expect(seen).toEqual(["حلقه ", "حلقه for <b>"]);
    const body = JSON.parse((d.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][1].body as string);
    expect(body.stream).toBe(true);
  });
  it("a stream cut by the server is an error (the learner can retry; nothing was counted)", async () => {
    expect(await askBarfi("fa", u, deps(() => ndjson([{ t: "Half" }, { error: "upstream" }])), () => {})).toEqual({ ok: false, problem: "error" });
    expect(await askBarfi("fa", u, deps(() => ndjson([{ t: "Half" }])), () => {})).toEqual({ ok: false, problem: "error" });
  });
  it("a server that does not stream answers in plain JSON as before", async () => {
    const seen: string[] = [];
    expect(await askBarfi("fa", u, deps(() => res({ reply: "Hi!" })), (s) => seen.push(s))).toEqual({ ok: true, reply: "Hi!" });
    expect(seen).toEqual([]);
  });
});
