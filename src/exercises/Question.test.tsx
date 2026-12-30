// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QuestionStep } from "./Question";
import { alternativeFor } from "./alternatives";
import type { Step } from "./common";
import { useStore } from "../store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const phrase = { text: "Proponents argue that the tax is fair.", meaning: "طرفداران استدلال می‌کنند که این مالیات منصفانه است." };
// The "I can't listen now" write step (turn 1 picks "write" for a single phrase).
const writeStep = alternativeFor({ kind: "listen", id: "en-arguments#l", phrase }, [phrase], { writeIntro: "w", chooseIntro: "c" }, 1) as Extract<Step, { kind: "question" }>;

describe("QuestionStep typed answer", () => {
  let el: HTMLDivElement, root: Root, answers: boolean[];
  beforeEach(() => { answers = []; el = document.createElement("div"); document.body.append(el); root = createRoot(el); });
  afterEach(() => { act(() => root.unmount()); el.remove(); });
  const show = (step: Extract<Step, { kind: "question" }>) => act(() => root.render(<QuestionStep step={step}
    frame={(body: ReactNode, footer: ReactNode) => <div>{body}<footer>{footer}</footer></div>}
    guide={{ image: "x.webp" } as never} speech={false} quitting={false} broke={0} onAnswer={(ok) => answers.push(ok)} onNext={() => {}} />));
  const input = () => el.querySelector("input.answer-input") as HTMLInputElement;
  const setNative = (v: string) => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), v);
  const type = (v: string) => act(() => { setNative(v); input().dispatchEvent(new Event("input", { bubbles: true })); });
  const check = () => act(() => { (el.querySelector("footer button") as HTMLButtonElement).click(); });

  it("accepts the sentence typed without its full stop", () => {
    expect(writeStep.q.type).toBe("fill");
    show(writeStep);
    type("Proponents argue that the tax is fair");
    check();
    expect(answers).toEqual([true]);
    expect(input().className).toContain("right");
  });

  it("grades what is in the field, even if the last word has not reached state yet (iOS composition)", () => {
    show(writeStep);
    type("Proponents argue that the tax is");
    act(() => { setNative("Proponents argue that the tax is fair"); }); // no input event yet: the keyboard is still composing
    check();
    expect(answers).toEqual([true]);
  });

  it("still marks a wrong sentence wrong", () => {
    show(writeStep);
    type("Critics claim that it hurts the poor");
    check();
    expect(answers).toEqual([false]);
  });
});

describe("QuestionStep typed Dari answer (Laal font)", () => {
  let el: HTMLDivElement, root: Root, answers: boolean[];
  beforeEach(() => { answers = []; localStorage.removeItem("barfi-laal-hint"); el = document.createElement("div"); document.body.append(el); root = createRoot(el); });
  afterEach(() => { act(() => root.unmount()); el.remove(); useStore.setState({ language: "fa" }); });
  const step = (answer: string[], sentence?: boolean) => ({ kind: "question", q: { type: "fill", prompt: "حداکثر چند چشمک در یک ثانیه مجاز است؟", answer, sentence } }) as Extract<Step, { kind: "question" }>;
  const show = (s: Extract<Step, { kind: "question" }>) => act(() => root.render(<QuestionStep key={Math.random()} step={s}
    frame={(body: ReactNode, footer: ReactNode) => <div>{body}<footer>{footer}</footer></div>}
    guide={{ image: "x.webp" } as never} speech={false} quitting={false} broke={0} onAnswer={(ok) => answers.push(ok)} onNext={() => {}} />));
  const input = () => el.querySelector("input.answer-input") as HTMLInputElement;
  const type = (v: string) => act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), v); input().dispatchEvent(new Event("input", { bubbles: true })); });
  const check = () => act(() => { (el.querySelector("footer button") as HTMLButtonElement).click(); });

  it("draws a Dari lesson's Dari answer in Laal, shows the hint once, and grades as before", () => {
    useStore.setState({ language: "fa" });
    show(step(["3", "۳", "سه"]));
    expect(input().classList.contains("laal")).toBe(true);
    expect(el.querySelector("[data-testid=laal-hint]")?.textContent).toContain("خط سرخ");
    type("سه");
    expect(input().style.fontFeatureSettings).toContain("calt");
    check();
    expect(answers).toEqual([true]);
    expect(el.querySelector("[data-testid=laal-hint]")).toBeNull(); // gone once answered
    show(step(["3", "۳", "سه"]));
    expect(input().classList.contains("laal")).toBe(true);
    expect(el.querySelector("[data-testid=laal-hint]")).toBeNull(); // only the first time
  });

  it("still marks a wrong Dari answer wrong (grading unchanged)", () => {
    useStore.setState({ language: "fa" });
    show(step(["خالی"]));
    type("پر");
    check();
    expect(answers).toEqual([false]);
  });

  it("leaves Pashto lessons, English answers and typed sentences in the app's font", () => {
    useStore.setState({ language: "ps" });
    show(step(["3", "۳", "درې"]));
    expect(input().classList.contains("laal")).toBe(false);
    expect(el.querySelector("[data-testid=laal-hint]")).toBeNull();
    useStore.setState({ language: "fa" });
    show(step(["cat"]));
    expect(input().classList.contains("laal")).toBe(false);
    show(step(["Proponents argue"], true));
    expect(input().classList.contains("laal")).toBe(false);
  });
});
