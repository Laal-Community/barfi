// @vitest-environment jsdom
// Without WebGL the tutor's Barfi is his picture standing still (no CSS motion); three.js never loads.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const h = vi.hoisted(() => ({ webgl: false, created: 0 }));
vi.mock("../../three/support", async (orig) => ({ ...(await orig<typeof import("../../three/support")>()), hasWebGL: () => h.webgl, loadGlb: () => Promise.resolve(null) }));
vi.mock("./tutorScene", () => ({ createTutorScene: () => { h.created++; throw new Error("not in tests"); } }));
import { TutorAvatar, tutorStill } from "./TutorAvatar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLDivElement;
beforeEach(() => { el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); });
afterEach(() => { act(() => root.unmount()); el.remove(); h.webgl = false; h.created = 0; });

describe("TutorAvatar", () => {
  it("shows the still picture for the state when WebGL is missing", async () => {
    const fb = vi.fn();
    await act(async () => { root.render(<TutorAvatar state="thinking" mood="confused" label="Barfi" onFallback={fb} />); });
    const box = el.querySelector(".tutor-avatar")!;
    expect(box.className).toContain("is-still");
    expect(box.getAttribute("data-state")).toBe("thinking");
    expect(box.getAttribute("data-renderer")).toBe("fallback");
    expect(box.getAttribute("data-testid")).toBe("tutor-stage");
    expect(box.getAttribute("data-expression")).toBe("confused");
    expect(el.querySelector("img")?.getAttribute("src")).toBe(tutorStill("thinking"));
    expect(el.querySelector("img")?.className).not.toMatch(/anim|bob|breathe|blink/);
    expect(fb).toHaveBeenCalledWith("webgl");
    expect(h.created).toBe(0);
  });
  it("falls back to the picture when the model is missing", async () => {
    h.webgl = true;
    const fb = vi.fn();
    await act(async () => { root.render(<TutorAvatar state="speaking" mood="encourage" onFallback={fb} />); });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(el.querySelector(".tutor-avatar")?.className).toContain("is-still");
    expect(el.querySelector(".tutor-avatar")?.getAttribute("data-expression")).toBe("encouraging");
    expect(fb).toHaveBeenCalledWith("error");
  });
});
