import { describe, expect, it } from "vitest";
import { Bone, Group, Mesh, type Object3D } from "three";
import { clothAt, dressBarfi, isTeal, outfit3d, OUTFIT_3D } from "./outfit3d";
import { ACCESSORIES } from "../mascot/accessories";
import { SHOP, accessoryOf } from "../lib/shop";

describe("Barfi's outfits in 3D", () => {
  it("can wear every outfit the shop sells, in the same slot as the drawn Barfi", () => {
    for (const it of SHOP.filter((x) => x.kind === "outfit")) {
      const id = accessoryOf(it.id);
      expect(OUTFIT_3D[id], id).toBe(it.value);
      expect(ACCESSORIES.find((a) => a.id === id)?.slot, id).toBe(it.value);
    }
  });

  it("wears one item per slot, the last one wins, and ignores unknown ids", () => {
    expect(outfit3d(["pakol", "karakul", "scarf-red", "nope", "kite"])).toEqual({ head: "karakul", neck: "scarf-red", held: "kite" });
    expect(outfit3d()).toEqual({});
  });

  it("finds his teal scarf by colour and nothing else of his", () => {
    expect(isTeal(30, 140, 120)).toBe(true);
    expect(isTeal(52, 170, 150)).toBe(true);
    for (const [r, g, b] of [[214, 217, 229], [30, 30, 40], [239, 139, 146], [91, 140, 192], [255, 255, 255]]) expect(isTeal(r, g, b)).toBe(false);
  });

  it("leaves the waistcoat open down the front with a gold edge, and keeps cloth off the head and legs", () => {
    expect(clothAt("waistcoat", -0.004, 0.4, 0.2)).toBe(0);       // belly shows
    expect(clothAt("waistcoat", 0.055, 0.4, 0.2)).toBe(1);        // gold edge
    expect(clothAt("waistcoat", 0.15, 0.4, 0.05)).toBe(2);        // side
    expect(clothAt("waistcoat", 0.1, 0.6, 0.1)).toBe(0);          // above the collar
    expect(clothAt("waistcoat", 0.1, 0.2, 0.0)).toBe(0);          // below the hem
    expect(clothAt("chapan", 0.1, 0.2, 0.0)).toBeGreaterThan(1);  // the chapan is long
    expect(clothAt("chapan", 0.1, 0.1, 0.0)).toBe(0);
  });

  it("fixes hats, glasses and the kite to his bones and takes them off again", () => {
    const model = new Group();
    const hips = new Bone(); hips.name = "mixamorigHips";
    const head = new Bone(); head.name = "mixamorigHead"; head.position.y = 0.59;
    const hand = new Bone(); hand.name = "mixamorigRightHand"; hand.position.set(-0.23, 0.27, 0.06);
    hips.add(head, hand); model.add(hips);
    const d = dressBarfi(model, ["pakol", "glasses-round", "kite", "scarf-red"]);
    expect(head.children.length).toBe(2);
    expect(hand.children.length).toBe(1);
    const meshes = (o: Object3D) => { let n = 0; o.traverse((x) => { if ((x as Mesh).isMesh) n++; }); return n; };
    expect(meshes(model)).toBeGreaterThan(5);
    expect(d.paint).toBeNull(); // no skinned body here (and no canvas in Node): nothing to paint
    d.dispose();
    expect(head.children.length).toBe(0);
    expect(hand.children.length).toBe(0);
    expect(meshes(model)).toBe(0);
  });
});
