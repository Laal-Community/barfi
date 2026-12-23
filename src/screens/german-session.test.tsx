// @vitest-environment jsdom
// A German lesson asks for the German voice only when it is missing, and shows its nouns in colour.
// A Goethe practice exam in a real session: it opens on how it works, runs against the clock, spends no energy, and
// when the time is up every unanswered item counts as wrong and the exam ends below the 60% mark.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const voice = { found: true };
vi.mock("../lib/germanVoice", async (orig) => ({ ...(await orig<typeof import("../lib/germanVoice")>()), hasGermanVoice: vi.fn(async () => voice.found) }));

import { Session } from "./Session";
import Practice from "./Practice";
import { useStore } from "../store";
import { loadCourse } from "../content";
import { GOETHE_MINUTES } from "../lib/goethe";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("German in a session", () => {
  let el: HTMLDivElement, root: Root;
  beforeAll(async () => { await loadCourse("de", "fa"); });
  beforeEach(() => {
    useStore.getState().reset();
    useStore.setState({ language: "fa" });
    useStore.getState().setCourse("de");
    el = document.createElement("div"); document.body.append(el); root = createRoot(el);
  });
  afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });

  it("opens on its first part with the clock running, spends no energy, and ends when time is up", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    vi.setSystemTime(new Date("2026-12-23T08:00:00Z"));
    const energy = useStore.getState().energy.value;
    await act(async () => root.render(<Session run={{ type: "path", itemId: "goethe-a1" }} onExit={() => {}} onRestart={() => {}} />));
    expect(el.querySelector("[data-testid=goethe-part]")?.textContent).toContain("Lesen");
    expect(el.querySelector("[data-testid=goethe-timer]")?.textContent).toBe("۱۵:۰۰");
    expect(useStore.getState().energy.value).toBe(energy);
    await act(async () => { vi.advanceTimersByTime(GOETHE_MINUTES.A1 * 60_000 + 1500); });
    expect(el.querySelector("[data-testid=goethe-timer]")).toBeNull();
    // Nothing answered: 0 of every item, not passed, and the attempt is not counted as passed.
    expect(useStore.getState().completed).not.toContain("goethe-a1");
    expect(el.textContent).toMatch(/۶۰٪/);
  });

  const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
  const lesson = async (course: "de" | "en") => {
    const c = await loadCourse(course, "fa");
    useStore.getState().setCourse(course);
    const id = c.units.flatMap((u) => u.lessons).find((l) => c.lessons[l].concept.some((x) => /^(der|die|das) /.test(x.term)) || course === "en")!;
    await act(async () => root.render(<Session run={{ type: "path", itemId: id }} onExit={() => {}} onRestart={() => {}} />));
    await flush();
  };
  it("a German lesson asks for the German voice when it is missing", async () => {
    localStorage.removeItem("barfi-de-voice");
    voice.found = false;
    await lesson("de");
    expect(el.querySelector("[data-testid=de-voice]")).not.toBeNull();
  });
  it("a German lesson says nothing when the voice is there, and colours its nouns", async () => {
    localStorage.removeItem("barfi-de-voice");
    voice.found = true;
    await lesson("de");
    expect(el.querySelector("[data-testid=de-voice]")).toBeNull();
    await act(async () => (el.querySelector(".session-foot button") as HTMLButtonElement).click()); // past the intro
    expect(el.querySelector("[data-testid=de-legend]")).not.toBeNull();
    expect(el.querySelector(".concept .de-noun .de-mark")).not.toBeNull();
  });
  it("an English lesson never asks for a German voice", async () => {
    localStorage.removeItem("barfi-de-voice");
    voice.found = false;
    await lesson("en");
    expect(el.querySelector("[data-testid=de-voice]")).toBeNull();
  });

  it("the German practice hub lists a Goethe practice exam per level; English has none", async () => {
    const start = vi.fn();
    await act(async () => root.render(<Practice onPractice={() => {}} onStart={start} />));
    const rows = [...el.querySelectorAll(".goethe-row")] as HTMLButtonElement[];
    expect(rows.map((r) => r.querySelector(".goethe-level")?.textContent)).toEqual(["A1", "A2", "B1", "B2", "C1"]);
    act(() => rows[2].click());
    expect(start).toHaveBeenCalledWith("goethe-b1");
    await loadCourse("en", "fa");
    act(() => useStore.getState().setCourse("en"));
    expect(el.querySelector(".goethe-row")).toBeNull();
  });
});
