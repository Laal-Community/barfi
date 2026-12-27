// @vitest-environment jsdom
// Super Barfi opens with two tabs: "Call Barfi" (the voice tutor, unchanged) and "Text Barfi" (a text chat). The last
// tab is remembered; the voice session itself shows without the tabs. Text Barfi keeps its chat on this device only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const h = vi.hoisted(() => ({ phase: "idle" as string }));
vi.mock("../../three/Live3D", () => ({ Live3D: () => <span data-testid="live3d" /> }));
vi.mock("./useTutor", () => ({
  useTutor: () => ({
    view: { phase: h.phase, active: null, notice: null, settings: { level: "beginner" }, caps: { configured: true, stt: true, voice: true, cloud: false } },
    start: vi.fn(),
  }),
}));
vi.mock("./TutorSession", () => ({ TutorSession: () => <div data-testid="tutor-session" /> }));
vi.mock("./TutorReview", () => ({ TutorReview: () => <div data-testid="tutor-review" /> }));

import SuperBarfi from "./SuperBarfi";
import { TextBarfi } from "./TextBarfi";
import { TUTOR } from "../../i18n/tutor";
import { useStore } from "../../store";
import { loadChat } from "../chat";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root, el: HTMLDivElement;
beforeEach(() => { localStorage.clear(); h.phase = "idle"; el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); useStore.setState({ language: "fa" }); });
afterEach(() => { act(() => root.unmount()); el.remove(); });

const $ = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const click = async (id: string) => { await act(async () => { $(id)!.click(); }); };
async function type(value: string) {
  const ta = $("chat-input") as HTMLTextAreaElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(ta, value);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Super Barfi tabs", () => {
  it("shows Call Barfi and Text Barfi in Dari, Call first", async () => {
    await act(async () => { root.render(<SuperBarfi />); });
    expect($("super-tab-call")!.textContent).toContain("تماس با برفی");
    expect($("super-tab-text")!.textContent).toContain("پیام به برفی");
    expect($("super-tab-call")!.getAttribute("aria-selected")).toBe("true");
    expect($("tutor-screen")).not.toBeNull();
    expect(el.textContent).not.toContain("بارفی");
  });
  it("Pashto labels", async () => {
    useStore.setState({ language: "ps" });
    await act(async () => { root.render(<SuperBarfi />); });
    expect($("super-tab-call")!.textContent).toContain("برفي ته زنګ");
    expect($("super-tab-text")!.textContent).toContain("برفي ته پیغام");
  });
  it("switches to Text Barfi and remembers it", async () => {
    await act(async () => { root.render(<SuperBarfi />); });
    await click("super-tab-text");
    expect($("text-barfi")).not.toBeNull();
    expect($("tutor-screen")).toBeNull();
    expect(JSON.parse(localStorage.getItem("barfi-super-ui")!)).toMatchObject({ tab: "text" });
    act(() => root.unmount()); root = createRoot(el);
    await act(async () => { root.render(<SuperBarfi />); });
    expect($("super-tab-text")!.getAttribute("aria-selected")).toBe("true");
  });
  it("a running voice call shows without the tabs", async () => {
    h.phase = "listening";
    await act(async () => { root.render(<SuperBarfi />); });
    expect($("tutor-session")).not.toBeNull();
    expect($("super-tab-call")).toBeNull();
  });
});

describe("Text Barfi", () => {
  it("sends a question, shows the answer in the chosen language direction, keeps it on the device, clears it", async () => {
    const ask = vi.fn(async () => ({ ok: true as const, reply: "**Hello** means سلام." }));
    let chatLang: "fa" | "ps" | "en" = "en";
    await act(async () => { root.render(<TextBarfi tt={TUTOR.fa} uiLang="fa" chatLang={chatLang} onChatLang={(l) => { chatLang = l; }} ask={ask} />); });
    expect($("chat-lang-en")!.getAttribute("aria-checked")).toBe("true");
    await type("What is hello?");
    await click("chat-send");
    expect(ask).toHaveBeenCalledWith("en", [expect.objectContaining({ role: "user", text: "What is hello?" })], undefined, expect.any(Function)); // streamed
    const answer = el.querySelector(".tb-msg.barfi[dir='ltr']")!;
    expect(answer.querySelector("strong")!.textContent).toBe("Hello");
    expect(loadChat().map((m) => m.role)).toEqual(["user", "barfi"]);
    await click("chat-clear");
    await click("chat-clear-yes");
    expect(loadChat()).toEqual([]);
    expect(el.querySelectorAll(".tb-msg.user")).toHaveLength(0);
  });
  it("shows Barfi's answer while it is still being written (streamed), then the final answer", async () => {
    let release: (v: { ok: true; reply: string }) => void = () => {};
    let push: (s: string) => void = () => {};
    const ask = vi.fn((_l: string, _h: unknown, _d: unknown, onText?: (s: string) => void) => { push = onText ?? (() => {}); return new Promise<{ ok: true; reply: string }>((r) => { release = r; }); });
    await act(async () => { root.render(<TextBarfi tt={TUTOR.fa} uiLang="fa" chatLang="fa" onChatLang={() => {}} ask={ask} />); });
    await type("حلقه چیست؟");
    await click("chat-send");
    expect($("chat-thinking")).not.toBeNull();
    await act(async () => { push("حلقه یعنی "); });
    expect($("chat-thinking")).toBeNull();
    expect($("chat-streaming")!.textContent).toContain("حلقه یعنی");
    await act(async () => { release({ ok: true, reply: "حلقه یعنی تکرار." }); });
    expect($("chat-streaming")).toBeNull();
    expect(loadChat().at(-1)).toMatchObject({ role: "barfi", text: "حلقه یعنی تکرار." });
  });
  it("shows the busy message and never renders HTML from an answer", async () => {
    const ask = vi.fn().mockResolvedValueOnce({ ok: false, problem: "busy" }).mockResolvedValueOnce({ ok: true, reply: "<img src=x onerror=alert(1)>" });
    await act(async () => { root.render(<TextBarfi tt={TUTOR.fa} uiLang="fa" chatLang="fa" onChatLang={() => {}} ask={ask} />); });
    await type("سلام");
    await click("chat-send");
    expect($("chat-problem")!.textContent).toContain(TUTOR.fa.problems.busy);
    await act(async () => { ($("chat-problem")!.querySelector("button") as HTMLButtonElement).click(); });
    expect(el.querySelector(".tb-msg.barfi img")).toBeNull();
    expect(el.querySelector(".tb-msg.barfi[dir='rtl']")!.textContent).toContain("<img");
  });
});
