// @vitest-environment jsdom
// The shop's try-on preview and the streak sheets must show Barfi wearing what was bought (the 3D Barfi does not wear
// outfits, so the preview uses the drawn one).
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { BarfiPreview } from "./BarfiPreview";
import { outfitAccessories } from "../lib/shop";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null, host: HTMLDivElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); root = null; host = null; });

async function show(items: string[]) {
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  await act(async () => { root!.render(<BarfiPreview accessories={outfitAccessories(items)} items={items} />); });
  // the drawn Barfi loads on demand
  for (let i = 0; i < 20 && !host.querySelector(".bp-live svg"); i++) await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  return host;
}

describe("BarfiPreview", () => {
  it("shows the drawn Barfi wearing every bought outfit item in its slot", async () => {
    const el = await show(["outfit-pakol", "outfit-scarf-red", "outfit-glasses-round", "outfit-chapan", "outfit-kite"]);
    expect(el.querySelector(".bp-live svg")).not.toBeNull();
    for (const slot of ["head", "neck", "eyes", "body", "held"]) expect(el.querySelector(`.lv-slot-${slot}`), slot).not.toBeNull();
    expect(el.querySelector(".bp-live img")).toBeNull();
  });

  it("shows the default teal scarf and nothing on the head when nothing is worn", async () => {
    const el = await show([]);
    expect(el.querySelector(".lv-slot-neck")).not.toBeNull();
    expect(el.querySelector(".lv-slot-head")).toBeNull();
  });
});
