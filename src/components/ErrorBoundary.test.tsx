// @vitest-environment jsdom
// A crash while drawing shows the "something broke" card instead of a blank screen, and is reported.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const reported = vi.hoisted(() => [] as unknown[]);
vi.mock("../lib/errorReport", () => ({ reportError: (e: unknown) => { reported.push(e); } }));
import ErrorBoundary from "./ErrorBoundary";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null, host: HTMLDivElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); });

function Boom(): never { throw new TypeError("kaboom"); }

describe("ErrorBoundary", () => {
  it("shows the crash card and reports the error with its component stack", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    host = document.createElement("div"); document.body.append(host); root = createRoot(host);
    act(() => root!.render(<ErrorBoundary><Boom /></ErrorBoundary>));
    expect(host.querySelector("[role=alert] button")).not.toBeNull();
    expect(reported).toHaveLength(1);
    expect((reported[0] as Error).message).toBe("kaboom");
    expect((reported[0] as Error).stack).toContain("component stack");
    quiet.mockRestore();
  });
  it("draws its children when nothing breaks", () => {
    host = document.createElement("div"); document.body.append(host); root = createRoot(host);
    act(() => root!.render(<ErrorBoundary><p>ok</p></ErrorBoundary>));
    expect(host.textContent).toBe("ok");
  });
});
