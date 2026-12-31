// @vitest-environment jsdom
// Plan badges beside names: blue for Barfi Super, gray for Barfi Plus, none for the free plan (own name and others').
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SuperBadge, BADGE_FILL } from "./SuperBadge";
import { useSuperBadges, resetSuperBadges, setBadgeFetcher, requestSuperBadges, flushSuperBadges, badgeTier } from "../lib/superBadge";
import { useStore } from "../store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b", C = "00000000-0000-4000-8000-00000000000c";
let root: Root, el: HTMLDivElement;
const draw = (node: React.ReactNode) => { act(() => root.render(node)); return el; };
beforeEach(() => { resetSuperBadges(); setBadgeFetcher(async () => null); el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
  useStore.setState({ language: "en" as never, superUntil: 0, barfiPlusUntil: 0 }); });
afterEach(() => { act(() => root.unmount()); el.remove(); setBadgeFetcher(null); useStore.setState({ superUntil: 0, barfiPlusUntil: 0 }); });

describe("my own badge", () => {
  it("free: none; Plus: gray; Super: blue", () => {
    expect(draw(<SuperBadge me />).innerHTML).toBe("");
    useStore.setState({ barfiPlusUntil: Date.now() + 60_000 });
    const plus = draw(<SuperBadge me />).querySelector("[data-plus-badge]")!;
    expect(plus.getAttribute("aria-label")).toBe("Barfi Plus");
    expect(plus.querySelector("path")!.getAttribute("fill")).toBe(BADGE_FILL.plus);
    useStore.setState({ superUntil: Date.now() + 60_000 });
    const sup = draw(<SuperBadge me />).querySelector("[data-super-badge]")!;
    expect(sup.querySelector("path")!.getAttribute("fill")).toBe(BADGE_FILL.super);
    expect(el.querySelector("[data-plus-badge]")).toBeNull();
  });
});

describe("others' badges", () => {
  it("come from plan_badges: Super blue, Plus gray, free nothing", async () => {
    setBadgeFetcher(async () => ({ ids: [A], plus: [B] }));
    requestSuperBadges([A, B, C]); await flushSuperBadges();
    const k = useSuperBadges.getState().known;
    expect(badgeTier({ me: false, ownTier: "free", known: k[A] })).toBe("super");
    expect(badgeTier({ me: false, ownTier: "free", known: k[B] })).toBe("plus");
    expect(badgeTier({ me: false, ownTier: "free", known: k[C] })).toBeNull();
    expect(draw(<SuperBadge userId={B} />).querySelector("[data-plus-badge]")).not.toBeNull();
    expect(draw(<SuperBadge userId={C} />).innerHTML).toBe("");
  });
  it("an old answer is not shown for ever", () => {
    expect(badgeTier({ me: false, ownTier: "free", known: [false, 0, true], now: Date.now() })).toBeNull();
  });
});
