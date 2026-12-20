// @vitest-environment jsdom
// The shop's try-on preview and the streak sheets must show Barfi wearing what was bought: in 3D the model wears it
// (three/outfit3d.ts); where 3D can't run (as here, jsdom has no WebGL) the drawn Barfi wears it.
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
  for (let i = 0; i < 20 && !host.querySelector(".bp-live svg, .bp-live img.char-still"); i++) await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  return host;
}

describe("BarfiPreview", () => {
  it("shows the drawn Barfi wearing every bought outfit item in its slot", async () => {
    const el = await show(["outfit-pakol", "outfit-scarf-red", "outfit-glasses-round", "outfit-chapan", "outfit-kite"]);
    expect(el.querySelector(".bp-live svg")).not.toBeNull();
    for (const slot of ["head", "neck", "eyes", "body", "held"]) expect(el.querySelector(`.lv-slot-${slot}`), slot).not.toBeNull();
    expect(el.querySelector(".bp-live img")).toBeNull();
  });

  it("shows his plain picture when nothing is worn", async () => {
    const el = await show([]);
    expect(el.querySelector(".bp-live img.char-still")).not.toBeNull();
    expect(el.querySelector(".lv-slot-head")).toBeNull();
  });
});
