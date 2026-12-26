// @vitest-environment jsdom
// Without WebGL the tutor's Barfi is his picture standing still (no CSS motion); three.js never loads.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const h = vi.hoisted(() => ({ webgl: false, created: 0 }));
vi.mock("../../three/support", async (orig) => ({ ...(await orig<typeof import("../../three/support")>()), hasWebGL: () => h.webgl, loadGlb: () => Promise.resolve(null) }));
vi.mock("./tutorScene", () => ({ createTutorScene: () => { h.created++; throw new Error("not in tests"); } }));
import { TutorAvatar, tutorStill, tutorRenderer, TUTOR_AVATAR_KEY } from "./TutorAvatar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLDivElement;
beforeEach(() => { el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); });
afterEach(() => { act(() => root.unmount()); el.remove(); h.webgl = false; h.created = 0; });

describe("TutorAvatar (WebGL, default)", () => {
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

describe("TutorAvatar (pre-rendered, behind ?avatar=rendered)", () => {
  const canPlay = HTMLMediaElement.prototype.canPlayType;
  const play = HTMLMediaElement.prototype.play;
  beforeEach(() => {
    HTMLMediaElement.prototype.canPlayType = () => "probably";
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    HTMLMediaElement.prototype.pause = vi.fn();
  });
  afterEach(() => { HTMLMediaElement.prototype.canPlayType = canPlay; HTMLMediaElement.prototype.play = play; });

  it("plays the rendered loops when switched on, one muted inline video per clip, crossfaded by state", async () => {
    await act(async () => { root.render(<TutorAvatar renderer="video" state="listening" label="Barfi" />); });
    const box = el.querySelector(".tutor-avatar")!;
    expect(box.getAttribute("data-renderer")).toBe("video");
    expect(box.getAttribute("data-clip")).toBe("listening");
    const vids = [...el.querySelectorAll("video")];
    expect(vids.map((v) => v.getAttribute("src"))).toEqual(["idle", "listening", "thinking", "talking"].map((c) => `/3d/tutor/render/barfi-${c}-light.mp4`));
    for (const v of vids) { expect(v.muted).toBe(true); expect(v.hasAttribute("playsinline")).toBe(true); expect(v.loop).toBe(true); }
    expect(el.querySelector('.tutor-rendered-layer.on')?.getAttribute("data-clip")).toBe("listening");
    await act(async () => { root.render(<TutorAvatar renderer="video" state="thinking" label="Barfi" />); });
    expect(el.querySelector('.tutor-rendered-layer.on')?.getAttribute("data-clip")).toBe("thinking");
    expect(h.created).toBe(0);
  });
  it("talks while the voice talks and settles to idle when it is quiet", async () => {
    const ls = { speaking: true, frame: () => ({ weights: { aa: 1 }, viseme: "aa", open: 1 }) } as unknown as import("../types").LipSyncService;
    await act(async () => { root.render(<TutorAvatar renderer="video" state="speaking" lipsync={ls} />); });
    expect(el.querySelector(".tutor-avatar")?.getAttribute("data-clip")).toBe("talking");
    expect(el.querySelector(".tutor-rendered-layer.on canvas.tutor-rendered-mouth")).not.toBeNull();
    (ls as { speaking: boolean }).speaking = false;
    await act(async () => { await new Promise((r) => setTimeout(r, 1000)); });
    expect(el.querySelector(".tutor-avatar")?.getAttribute("data-clip")).toBe("idle");
  });
  it("shows the still picture when video can't play", async () => {
    HTMLMediaElement.prototype.canPlayType = () => "";
    const fb = vi.fn();
    await act(async () => { root.render(<TutorAvatar renderer="video" state="idle" onFallback={fb} />); });
    expect(el.querySelector(".tutor-avatar")?.getAttribute("data-renderer")).toBe("fallback");
    expect(el.querySelector("img")?.getAttribute("src")).toBe(tutorStill("idle"));
    expect(fb).toHaveBeenCalledWith("video");
  });
});

describe("tutorRenderer switch", () => {
  afterEach(() => { window.history.replaceState(null, "", "/"); localStorage.clear(); });
  it("is live WebGL by default; ?avatar=rendered switches and is remembered; ?avatar=webgl switches back", () => {
    expect(tutorRenderer()).toBe("webgl");
    window.history.replaceState(null, "", "/?avatar=rendered");
    expect(tutorRenderer()).toBe("video");
    expect(localStorage.getItem(TUTOR_AVATAR_KEY)).toBe("rendered");
    window.history.replaceState(null, "", "/");
    expect(tutorRenderer()).toBe("video");
    window.history.replaceState(null, "", "/?avatar=webgl");
    expect(tutorRenderer()).toBe("webgl");
    window.history.replaceState(null, "", "/");
    expect(tutorRenderer()).toBe("webgl");
  });
});
