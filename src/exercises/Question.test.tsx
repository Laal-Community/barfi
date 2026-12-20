// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QuestionStep } from "./Question";
import { alternativeFor } from "./alternatives";
import type { Step } from "./common";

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
