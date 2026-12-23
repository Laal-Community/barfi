// @vitest-environment jsdom
// The German parts on screen: der/die/das colours with marker letters and plurals, the umlaut keys above typed answers,
// the German voice prompt, and the Goethe practice exam's cards, clock and list.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

const voice = { found: false as boolean | null, native: false };
vi.mock("../lib/germanVoice", async (orig) => ({
  ...(await orig<typeof import("../lib/germanVoice")>()),
  hasGermanVoice: vi.fn(async () => voice.found),
  openVoiceInstall: vi.fn(async () => {}),
}));
vi.mock("../lib/platform", async (orig) => ({ ...(await orig<typeof import("../lib/platform")>()), isNative: () => voice.native }));

import { useStore } from "../store";
import { loadCourse } from "../content";
import { ConceptTerm, DeText, ArticleLegend } from "./DeText";
import { UmlautKeys, insertAt } from "./UmlautKeys";
import { GermanVoicePrompt } from "./GermanVoicePrompt";
import { GoetheList, GoethePartCard, GoetheTimer, clockText } from "./Goethe";
import { QuestionStep } from "../exercises/Question";
import { ListenStep } from "../exercises/Listen";
import { openVoiceInstall } from "../lib/germanVoice";
import type { Step } from "../exercises/common";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let el: HTMLDivElement, root: Root;
beforeAll(async () => { await loadCourse("de", "fa"); await loadCourse("en", "fa"); });
beforeEach(() => {
  localStorage.clear();
  useStore.setState({ language: "fa" });
  useStore.getState().setCourse("de");
  el = document.createElement("div"); document.body.append(el); root = createRoot(el);
});
afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });
const show = (n: ReactNode) => act(() => root.render(<>{n}</>));
const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
const frame = (body: ReactNode, footer: ReactNode) => <div>{body}<footer>{footer}</footer></div>;
const common = { frame, guide: { image: "x.webp" } as never, speech: true, quitting: false, broke: 0, onAnswer: () => {}, onNext: () => {} };

describe("der/die/das colours", () => {
  it("colours a noun card in its article's colour with its marker letter, and adds the plural", () => {
    show(<ConceptTerm c={{ emoji: "🪑", term: "der Tisch", meaning: "میز", plural: "die Tische" }} german />);
    const nouns = el.querySelectorAll(".de-noun");
    expect(nouns[0].className).toContain("de-m");
    expect(nouns[0].textContent).toBe("der Tischr");
    expect(nouns[0].querySelector(".de-mark")?.textContent).toBe("r");
    expect(nouns[0].getAttribute("title")).toContain("der");
    expect(el.querySelector(".de-plural")?.textContent).toBe(", die Tischee");
    expect(nouns[1].className).toContain("de-pl");
  });
  it("shows the singular alone when no plural is known, and no colour outside German", () => {
    show(<ConceptTerm c={{ emoji: "🥛", term: "die Milch", meaning: "شیر" }} german />);
    expect(el.querySelector(".de-plural")).toBeNull();
    expect(el.querySelector(".de-f")).not.toBeNull();
    show(<ConceptTerm c={{ emoji: "🥛", term: "die Milch", meaning: "شیر" }} german={false} />);
    expect(el.querySelector(".de-noun")).toBeNull();
  });
  it("colours the course's nouns inside a German sentence", () => {
    show(<DeText text="Das Tier ist groß." />);
    expect(el.querySelector(".de-n")?.textContent).toBe("Das Tiers");
    expect(el.textContent).toBe("Das Tiers ist groß.");
    act(() => useStore.getState().setCourse("en"));
    expect(el.querySelector(".de-noun")).toBeNull();
    expect(el.textContent).toBe("Das Tier ist groß.");
  });
  it("explains the colours in the learner's language", () => {
    show(<ArticleLegend />);
    expect(el.querySelector("[data-testid=de-legend]")?.textContent).toMatch(/der آبی.*die سرخ.*das سبز/);
  });
  it("colours the three buttons of the «Which article?» drill", () => {
    const step: Extract<Step, { kind: "question" }> = { kind: "question", id: "x#art-Tisch", q: { type: "mcq", prompt: "?", quote: "Tisch", options: ["der", "die", "das"], answer: 0 } };
    show(<QuestionStep step={step} {...common} />);
    const buttons = [...el.querySelectorAll("button.choice")];
    expect(buttons.map((b) => b.querySelector(".de-noun")?.getAttribute("data-gender"))).toEqual(["m", "f", "n"]);
  });
});

describe("umlaut keys", () => {
  it("types the letter where the cursor is, over a selection", () => {
    expect(insertAt("Mdchen", "ä", 1, 1)).toEqual({ value: "Mädchen", caret: 2 });
    expect(insertAt("Strasse", "ß", 4, 6)).toEqual({ value: "Straße", caret: 5 });
    expect(insertAt("", "Ü", null, null)).toEqual({ value: "Ü", caret: 1 });
    expect(insertAt("ab", "ö", 9, 9)).toEqual({ value: "abö", caret: 3 });
  });
  const fill: Extract<Step, { kind: "question" }> = { kind: "question", q: { type: "fill", prompt: "?", answer: ["das Mädchen"] } };
  const input = () => el.querySelector("input.answer-input") as HTMLInputElement;
  const setNative = (v: string) => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), v);
  it("sits above a typed answer in German and writes into it", () => {
    const answers: boolean[] = [];
    show(<QuestionStep step={fill} {...common} onAnswer={(ok) => answers.push(ok)} />);
    const keys = el.querySelector("[data-testid=umlaut-keys]")!;
    expect([...keys.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["ä", "ö", "ü", "ß", "⇧"]);
    act(() => { setNative("das Mdchen"); input().dispatchEvent(new Event("input", { bubbles: true })); });
    input().setSelectionRange(5, 5);
    act(() => (keys.querySelectorAll("button")[0] as HTMLButtonElement).click());
    expect(input().value).toBe("das Mädchen");
    act(() => (el.querySelector("footer button") as HTMLButtonElement).click());
    expect(answers).toEqual([true]);
  });
  it("shift gives the capitals Ä Ö Ü, for one letter", () => {
    show(<QuestionStep step={fill} {...common} />);
    const keys = () => [...el.querySelectorAll("[data-testid=umlaut-keys] button")] as HTMLButtonElement[];
    act(() => keys()[keys().length - 1].click());
    expect(keys().map((b) => b.textContent)).toEqual(["Ä", "Ö", "Ü", "⇧"]);
    act(() => keys()[0].click());
    expect(input().value).toBe("Ä");
    expect(keys()[0].textContent).toBe("ä");
  });
  it("keeps the keyboard open: pressing a key does not take the focus", () => {
    show(<QuestionStep step={fill} {...common} />);
    const ev = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    el.querySelector("[data-testid=umlaut-keys] button")!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
  it("also above the listening answer; never in other courses", () => {
    show(<ListenStep {...common} phrase={{ text: "Guten Tag", meaning: "روز بخیر" }} />);
    expect(el.querySelector("[data-testid=umlaut-keys]")).not.toBeNull();
    act(() => useStore.getState().setCourse("en"));
    show(<QuestionStep step={fill} {...common} />);
    expect(el.querySelector("[data-testid=umlaut-keys]")).toBeNull();
  });
  it("works with any input through its ref", () => {
    const ref = { current: null as HTMLInputElement | null };
    let got = "";
    show(<><UmlautKeys input={ref} onInsert={(v) => { got = v; }} /><input ref={(x) => { ref.current = x; }} defaultValue="Gr" /></>);
    ref.current!.setSelectionRange(2, 2);
    act(() => (el.querySelector("[data-testid=umlaut-keys] button:nth-child(4)") as HTMLButtonElement).click());
    expect(got).toBe("Grß");
  });
});

describe("German voice prompt", () => {
  const prompt = () => el.querySelector("[data-testid=de-voice]");
  beforeEach(() => { voice.found = false; voice.native = false; vi.mocked(openVoiceInstall).mockClear(); });
  it("shows nothing when the voice is installed, and never checks again after that", async () => {
    voice.found = true;
    show(<GermanVoicePrompt active />); await flush();
    expect(prompt()).toBeNull();
    expect(JSON.parse(localStorage.getItem("barfi-de-voice")!).installed).toBe(true);
    voice.found = false;
    show(<GermanVoicePrompt key="again" active />); await flush();
    expect(prompt()).toBeNull();
  });
  it("on the website explains where to add the voice (no Install button)", async () => {
    show(<GermanVoicePrompt active />); await flush();
    expect(prompt()?.textContent).toContain("صدای آلمانی");
    expect(prompt()?.querySelectorAll("li").length).toBe(4);
    expect([...prompt()!.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["فهمیدم"]);
  });
  it("on Android offers Install (the phone's own download) and Later", async () => {
    voice.native = true;
    show(<GermanVoicePrompt active />); await flush();
    const [install, later] = [...prompt()!.querySelectorAll("button")];
    expect([install.textContent, later.textContent]).toEqual(["نصب", "بعداً"]);
    act(() => install.click());
    expect(openVoiceInstall).toHaveBeenCalledTimes(1);
    // Back from the settings with the voice installed: the prompt closes by itself.
    voice.found = true;
    act(() => { window.dispatchEvent(new Event("barfi:resume")); }); await flush();
    expect(prompt()).toBeNull();
    expect(JSON.parse(localStorage.getItem("barfi-de-voice")!).installed).toBe(true);
  });
  it("after Later, not again the same day; again on another day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-23T08:00:00Z"));
    voice.native = true;
    show(<GermanVoicePrompt active />); await flush();
    act(() => (prompt()!.querySelectorAll("button")[1] as HTMLButtonElement).click());
    expect(prompt()).toBeNull();
    show(<GermanVoicePrompt key="lesson2" active />); await flush(); // another German lesson the same day
    expect(prompt()).toBeNull();
    vi.setSystemTime(new Date("2026-12-24T08:00:00Z"));
    show(<GermanVoicePrompt key="lesson3" active />); await flush();
    expect(prompt()).not.toBeNull();
  });
  it("does nothing when the device cannot tell (or outside a German lesson)", async () => {
    voice.found = null;
    show(<GermanVoicePrompt active />); await flush();
    expect(prompt()).toBeNull();
    voice.found = false;
    show(<GermanVoicePrompt active={false} />); await flush();
    expect(prompt()).toBeNull();
  });
});

describe("Goethe practice exam on screen", () => {
  it("opens with how it works: three parts, 60% to pass, practice and not official", () => {
    show(<GoethePartCard step={{ kind: "part", part: "lesen", index: 1, count: 3 }} level="B1" />);
    const t = el.textContent!;
    expect(t).toContain("Lesen");
    expect(t).toContain("۶۰٪");
    expect(t).toContain("Goethe-Zertifikat");
    expect(t).toContain("رسمی نیست");
    show(<GoethePartCard step={{ kind: "part", part: "hoeren", index: 2, count: 3 }} level="B1" />);
    expect(el.textContent).toContain("Hören");
    expect(el.textContent).not.toContain("۶۰٪");
  });
  it("counts down and ends the exam when the time is up", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-23T08:00:00Z"));
    const expire = vi.fn();
    show(<GoetheTimer deadline={Date.now() + 61_000} onExpire={expire} />);
    expect(el.textContent).toBe("۰۱:۰۱");
    act(() => vi.advanceTimersByTime(2000));
    expect(el.querySelector(".exam-timer")!.className).toContain("low");
    act(() => vi.advanceTimersByTime(60_000));
    expect(expire).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(5000));
    expect(expire).toHaveBeenCalledTimes(1);
    expect(clockText(-5)).toBe("00:00");
  });
  it("lists one exam per level with its time, ticks the passed ones and starts by id", () => {
    const start = vi.fn();
    show(<GoetheList levels={["A1", "B1"]} completed={["goethe-b1"]} counts={{ A1: 15, B1: 16 }} onStart={start} />);
    const rows = [...el.querySelectorAll(".goethe-row")] as HTMLButtonElement[];
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("۱۵");
    expect(rows[0].querySelector(".goethe-done")).toBeNull();
    expect(rows[1].querySelector(".goethe-done")).not.toBeNull();
    act(() => rows[1].click());
    expect(start).toHaveBeenCalledWith("goethe-b1");
    expect(el.textContent).toContain("رسمی نیست");
  });
});
