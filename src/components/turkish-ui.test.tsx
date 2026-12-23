// @vitest-environment jsdom
// The Turkish parts on screen: ç ğ ı İ ö ş ü keys above typed answers, Turkish-aware checking, the Turkish voice prompt
// (only when the voice is missing), the TYS-style practice exam's cards and list, no der/die/das anywhere, and the
// course badges: country flags drawn as SVG, and the course sheet's counts.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

const voice = { found: false as boolean | null, native: false };
vi.mock("../lib/germanVoice", async (orig) => ({
  ...(await orig<typeof import("../lib/germanVoice")>()),
  hasGermanVoice: vi.fn(async () => true),
  hasTurkishVoice: vi.fn(async () => voice.found),
}));
vi.mock("../lib/platform", async (orig) => ({ ...(await orig<typeof import("../lib/platform")>()), isNative: () => voice.native }));

import { useStore } from "../store";
import { loadCourse, getOutline, PICK_COURSES } from "../content";
import { CourseVoicePrompt } from "./GermanVoicePrompt";
import { GoetheList, GoethePartCard } from "./Goethe";
import { CoursePick } from "./CourseSheet";
import { QuestionStep } from "../exercises/Question";
import { ListenStep } from "../exercises/Listen";
import { hasTurkishVoice } from "../lib/germanVoice";
import { artUrl } from "./art";
import { UI } from "../i18n/ui";
import type { Step } from "../exercises/common";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let el: HTMLDivElement, root: Root;
beforeAll(async () => { await loadCourse("tr", "fa"); });
beforeEach(() => {
  localStorage.clear();
  useStore.setState({ language: "fa" });
  useStore.getState().setCourse("tr");
  el = document.createElement("div"); document.body.append(el); root = createRoot(el);
});
afterEach(() => { act(() => root.unmount()); el.remove(); useStore.getState().setCourse("code"); });
const show = (n: ReactNode) => act(() => root.render(<>{n}</>));
const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
const frame = (body: ReactNode, footer: ReactNode) => <div>{body}<footer>{footer}</footer></div>;
const common = { frame, guide: { image: "x.webp" } as never, speech: true, quitting: false, broke: 0, onAnswer: () => {}, onNext: () => {} };
const input = () => el.querySelector("input.answer-input") as HTMLInputElement;
const setNative = (v: string) => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), v);
const keys = () => [...el.querySelectorAll("[data-testid=umlaut-keys] button")] as HTMLButtonElement[];

describe("Turkish letter keys", () => {
  const fill: Extract<Step, { kind: "question" }> = { kind: "question", q: { type: "fill", prompt: "?", answer: ["öğretmen"] } };
  it("shows ç ğ ı İ ö ş ü above a typed answer, Turkish capitals with shift", () => {
    show(<QuestionStep step={fill} {...common} />);
    expect(keys().map((b) => b.textContent)).toEqual(["ç", "ğ", "ı", "İ", "ö", "ş", "ü", "⇧"]);
    expect(keys()[0].getAttribute("lang")).toBe("tr");
    act(() => keys().at(-1)!.click());
    expect(keys().map((b) => b.textContent)).toEqual(["Ç", "Ğ", "I", "İ", "Ö", "Ş", "Ü", "⇧"]);
    act(() => keys()[0].click());
    expect(input().value).toBe("Ç");
  });
  it("writes into the answer, and accepts it typed without the Turkish letters too", () => {
    const answers: boolean[] = [];
    show(<QuestionStep step={fill} {...common} onAnswer={(ok) => answers.push(ok)} />);
    act(() => { setNative("ogretmen"); input().dispatchEvent(new Event("input", { bubbles: true })); });
    act(() => (el.querySelector("footer button") as HTMLButtonElement).click());
    expect(answers).toEqual([true]);
    expect(el.textContent).not.toContain("öğretmen"); // right first time: no correction shown
  });
  it("also above the listening answer", () => {
    show(<ListenStep {...common} phrase={{ text: "Günaydın", meaning: "صبح بخیر" }} />);
    expect(keys()[0].textContent).toBe("ç");
  });
  it("keeps German keys for German and none for English", () => {
    act(() => useStore.getState().setCourse("de"));
    show(<QuestionStep step={fill} {...common} />);
    expect(keys().map((b) => b.textContent)).toEqual(["ä", "ö", "ü", "ß", "⇧"]);
    act(() => useStore.getState().setCourse("en"));
    show(<QuestionStep step={fill} {...common} />);
    expect(keys()).toHaveLength(0);
  });
  it("shows Turkish choices as plain text: no der/die/das colours", () => {
    const step: Extract<Step, { kind: "question" }> = { kind: "question", q: { type: "mcq", prompt: "?", options: ["die elma", "das su", "der ev"], answer: 0, quote: "die ev" } };
    show(<QuestionStep step={step} {...common} />);
    expect(el.querySelector(".de-noun")).toBeNull();
  });
});

describe("Turkish voice prompt", () => {
  const prompt = () => el.querySelector("[data-testid=de-voice]");
  beforeEach(() => { voice.found = false; voice.native = false; vi.mocked(hasTurkishVoice).mockClear(); });
  it("asks for the Turkish voice when it is missing, with Install on Android", async () => {
    voice.native = true;
    show(<CourseVoicePrompt course="tr" active />); await flush();
    expect(prompt()?.getAttribute("data-course")).toBe("tr");
    expect(prompt()?.textContent).toContain("صدای ترکی");
    expect(prompt()?.textContent).toContain("Türkçe (Türkiye)");
    expect([...prompt()!.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["نصب", "بعداً"]);
  });
  it("is never shown once the Turkish voice is installed, and keeps its own memory apart from German's", async () => {
    voice.found = true;
    show(<CourseVoicePrompt course="tr" active />); await flush();
    expect(prompt()).toBeNull();
    expect(JSON.parse(localStorage.getItem("barfi-tr-voice")!).installed).toBe(true);
    expect(localStorage.getItem("barfi-de-voice")).toBeNull();
    voice.found = false;
    show(<CourseVoicePrompt key="again" course="tr" active />); await flush();
    expect(prompt()).toBeNull();
    expect(hasTurkishVoice).toHaveBeenCalledTimes(1);
  });
  it("never for English or programming", async () => {
    show(<CourseVoicePrompt course="en" active />); await flush();
    expect(prompt()).toBeNull();
    expect(hasTurkishVoice).not.toHaveBeenCalled();
  });
});

describe("TYS-style practice exam on screen", () => {
  it("opens with its parts in Turkish, says it is practice for the TYS and not official", () => {
    show(<GoethePartCard step={{ kind: "part", part: "lesen", index: 1, count: 3 }} level="B1" />);
    const t = el.textContent!;
    expect(t).toContain("Okuma");
    expect(t).toContain("Türkçe Yeterlik Sınavı (TYS)");
    expect(t).toContain("رسمی نیست");
    expect(t).not.toContain("Goethe");
    expect(el.querySelector(".goethe-part-name")?.getAttribute("lang")).toBe("tr");
  });
  it("lists one exam per level and starts the Turkish one by its id", () => {
    const start = vi.fn();
    show(<GoetheList levels={["A1", "B1"]} completed={["tys-a1"]} counts={{ A1: 16, B1: 16 }} onStart={start} course="tr" />);
    expect(el.textContent).toContain("TYS");
    expect(el.querySelectorAll(".goethe-done")).toHaveLength(1);
    act(() => (el.querySelectorAll(".goethe-row")[1] as HTMLButtonElement).click());
    expect(start).toHaveBeenCalledWith("tys-b1");
  });
});

describe("course badges", () => {
  const svg = (name: Parameters<typeof artUrl>[0]) => decodeURIComponent(artUrl(name).slice("data:image/svg+xml,".length));
  it("are the country flags for the language courses, drawn as SVG (no emoji)", () => {
    expect(UI.fa.courses.en[0]).toBe("courseEn");
    expect(UI.fa.courses.de[0]).toBe("courseDe");
    expect(UI.fa.courses.tr[0]).toBe("courseTr");
    expect(svg("courseEn")).toMatch(/#012169/i); // Union Jack blue
    expect(svg("courseEn")).toMatch(/#c8102e/i); // and red
    expect(svg("courseDe")).toMatch(/#dd0000/i);
    expect(svg("courseDe")).toMatch(/#ffce00/i);
    expect(svg("courseTr")).toMatch(/#e30a17/i);
    for (const n of ["courseEn", "courseDe", "courseTr"] as const) {
      expect(svg(n)).not.toMatch(/\p{Extended_Pictographic}|\p{Regional_Indicator}/u);
      expect(svg(n)).toContain('clip-path="url(#fc)"'); // the same rounded card as every course badge
    }
    expect(svg("courseCode")).not.toContain("#fc"); // programming keeps its </> badge
  });
  it("show in the picker in the order programming, English, German, Turkish", () => {
    show(<CoursePick />);
    expect(PICK_COURSES).toEqual(["code", "en", "de", "tr"]);
    const imgs = [...el.querySelectorAll(".course-pick .course-ic img")] as HTMLImageElement[];
    expect(imgs.map((i) => i.getAttribute("src"))).toEqual(["courseCode", "courseEn", "courseDe", "courseTr"].map((n) => artUrl(n as never)));
  });
  it("count big units in the course sheet only when the course has them", () => {
    show(<CoursePick />);
    act(() => (el.querySelectorAll(".course-pick .course-ic")[2] as HTMLButtonElement).click());
    const totals = document.querySelector(".cs-totals")!.textContent!;
    const de = getOutline("de", "fa");
    expect(de.hasGroups).toBe(false);
    expect(totals).toContain(UI.fa.chaptersN(String(de.units.length).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d])));
    expect(totals).not.toContain(UI.fa.unitsN(String(de.groups.length).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d])));
  });
});
