// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import PythonIDE from "./PythonIDE";
import { backDepth, handleBack } from "../lib/back";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// jsdom has no element scrolling; the console scrolls to its newest line.
if (!Element.prototype.scrollTo) Element.prototype.scrollTo = () => {};

/** A stand-in for the Pyodide worker: the test says when Python is ready or failed. */
class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  sent: unknown[] = [];
  terminated = false;
  constructor(_url: unknown, opts?: { type?: string }) { void opts?.type; FakeWorker.all.push(this); }
  postMessage(m: unknown) { this.sent.push(m); }
  terminate() { this.terminated = true; }
  emit(data: unknown) { act(() => this.onmessage?.({ data } as MessageEvent)); }
}
const lastWorker = () => FakeWorker.all[FakeWorker.all.length - 1];

describe("PythonIDE", () => {
  let el: HTMLDivElement, root: Root, backs: number;
  beforeEach(() => {
    FakeWorker.all = [];
    backs = 0;
    vi.stubGlobal("Worker", FakeWorker);
    el = document.createElement("div");
    document.body.append(el);
    root = createRoot(el);
    act(() => root.render(<PythonIDE onBack={() => backs++} />));
  });
  afterEach(() => { act(() => root.unmount()); el.remove(); vi.unstubAllGlobals(); });
  const q = (s: string) => el.querySelector(s);
  const click = (b: Element | null) => act(() => { (b as HTMLButtonElement).click(); });
  const runBtn = () => q(".ide-run") as HTMLButtonElement | null;

  it("shows a skeleton with the back button until Python is ready, then the editor with Run", () => {
    expect(q(".ide-skel")).not.toBeNull();
    expect(q(".ide-back")).not.toBeNull();
    expect(q(".ide-editor")).toBeNull();
    expect(runBtn()).toBeNull();
    lastWorker().emit({ type: "ready" });
    expect(q(".ide-skel")).toBeNull();
    expect(q(".ide-editor")).not.toBeNull();
    expect(runBtn()!.disabled).toBe(false);
  });

  it("the back button leaves the IDE", () => {
    click(q(".ide-back"));
    expect(backs).toBe(1);
  });

  it("a failed load shows an error with a retry that starts Python again", () => {
    const first = lastWorker();
    first.emit({ type: "fail", error: "network" });
    expect(q(".ide-skel")).toBeNull();
    expect(q(".ide-fail[role=alert]")).not.toBeNull();
    expect(first.terminated).toBe(true);
    click(q(".ide-fail .btn.primary"));
    expect(FakeWorker.all.length).toBe(3); // the support probe, the failed worker, the new one
    expect(q(".ide-skel")).not.toBeNull();
    lastWorker().emit({ type: "ready" });
    expect(q(".ide-editor")).not.toBeNull();
  });

  it("Run is disabled while Python restarts after it was ready", () => {
    lastWorker().emit({ type: "ready" });
    click(runBtn());
    click(q(".ide-run.danger")); // Stop: a new worker loads, the IDE stays on screen
    expect(q(".ide-skel")).toBeNull();
    expect(runBtn()!.disabled).toBe(true);
    lastWorker().emit({ type: "ready" });
    expect(runBtn()!.disabled).toBe(false);
  });

  it("editor fullscreen: back button and back gesture leave fullscreen first, then the IDE", () => {
    lastWorker().emit({ type: "ready" });
    const depth = backDepth();
    click(q(".ide-tabs-row .ide-zoom"));
    expect(q(".ide")!.classList.contains("zoom-editor")).toBe(true);
    expect(q(".ide-run")).not.toBeNull(); // Run stays reachable
    expect(backDepth()).toBe(depth + 1);
    act(() => { handleBack(); });
    expect(q(".ide")!.classList.contains("zoom")).toBe(false);
    expect(backs).toBe(0);
    click(q(".ide-tabs-row .ide-zoom"));
    click(q(".ide-back"));
    expect(q(".ide")!.classList.contains("zoom")).toBe(false);
    expect(backs).toBe(0);
    act(() => { handleBack(); });
    expect(backs).toBe(1);
  });

  it("output fullscreen keeps Run and the input box, and Escape leaves it", () => {
    lastWorker().emit({ type: "ready" });
    click(q(".ide-console-head .ide-zoom"));
    expect(q(".ide")!.classList.contains("zoom-console")).toBe(true);
    expect(q(".ide-run")).not.toBeNull();
    expect(q(".ide-input textarea")).not.toBeNull();
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(q(".ide")!.classList.contains("zoom")).toBe(false);
  });
});
