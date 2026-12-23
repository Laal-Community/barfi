// @vitest-environment jsdom
// A Turkish lesson in a real session: it asks for the Turkish voice only when it is missing and shows no der/die/das
// legend; the Turkish practice hub lists the TYS-style practice exams, and one runs timed without spending energy.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const voice = { found: true };
vi.mock("../lib/germanVoice", async (orig) => ({
  ...(await orig<typeof import("../lib/germanVoice")>()),
  hasGermanVoice: vi.fn(async () => true),
  hasTurkishVoice: vi.fn(async () => voice.found),
}));

import { Session } from "./Session";
import Practice from "./Practice";
import { useStore } from "../store";
import { loadCourse } from "../content";
import { GOETHE_MINUTES } from "../lib/goethe";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Turkish in a session", () => {
  let el: HTMLDivElement, root: Root;
  beforeAll(async () => { await loadCourse("tr", "fa"); });
  beforeEach(() => {
    useStore.getState().reset();
    useStore.setState({ language: "fa" });
    useStore.getState().setCourse("tr");
    localStorage.removeItem("barfi-tr-voice");
    el = document.createElement("div"); document.body.append(el); root = createRoot(el);
  });
  afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });
  const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
  const lesson = async () => {
    const c = await loadCourse("tr", "fa");
    await act(async () => root.render(<Session run={{ type: "path", itemId: c.units[0].lessons[0] }} onExit={() => {}} onRestart={() => {}} />));
    await flush();
  };

  it("a Turkish lesson asks for the Turkish voice when it is missing", async () => {
    voice.found = false;
    await lesson();
    expect(el.querySelector("[data-testid=de-voice]")?.textContent).toContain("ترکی");
  });
  it("says nothing when the voice is there, and shows no der/die/das legend or colours", async () => {
    voice.found = true;
    await lesson();
    expect(el.querySelector("[data-testid=de-voice]")).toBeNull();
    await act(async () => (el.querySelector(".session-foot button") as HTMLButtonElement).click()); // past the intro
    expect(el.querySelector("[data-testid=de-legend]")).toBeNull();
    expect(el.querySelector(".de-noun")).toBeNull();
  });
  it("the practice hub lists a TYS-style practice exam per level", async () => {
    const start = vi.fn();
    await act(async () => root.render(<Practice onPractice={() => {}} onStart={start} />));
    expect(el.textContent).toContain("TYS");
    const rows = [...el.querySelectorAll(".goethe-row")] as HTMLButtonElement[];
    expect(rows.map((r) => r.querySelector(".goethe-level")?.textContent)).toEqual(["A1", "A2", "B1", "B2", "C1"]);
    act(() => rows[0].click());
    expect(start).toHaveBeenCalledWith("tys-a1");
  });
  it("a TYS-style exam opens on Okuma with the clock running, spends no energy, and ends when time is up", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    vi.setSystemTime(new Date("Wed 2026-12-23 12:30 PM (UTC+04:30)"));
    const energy = useStore.getState().energy.value;
    await act(async () => root.render(<Session run={{ type: "path", itemId: "tys-a1" }} onExit={() => {}} onRestart={() => {}} />));
    expect(el.querySelector("[data-testid=goethe-part]")?.textContent).toContain("Okuma");
    expect(el.querySelector("[data-testid=goethe-timer]")?.textContent).toBe("۱۵:۰۰");
    expect(useStore.getState().energy.value).toBe(energy);
    await act(async () => { vi.advanceTimersByTime(GOETHE_MINUTES.A1 * 60_000 + 1500); });
    expect(el.querySelector("[data-testid=goethe-timer]")).toBeNull();
    expect(useStore.getState().completed).not.toContain("tys-a1");
  });
});
