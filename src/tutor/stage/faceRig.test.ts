// The tutor Barfi's face rules, and that the files they point at exist: the GLB's viseme morph targets and clips,
// the face textures and the mouth/eye strips.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { VISEMES } from "../types";
import {
  BLINK_S, BlinkClock, EXPRESSIONS, FACE_LAYERS, LOOKS, MOUTH_SLOT, TUTOR_FACES, approach, expressionFor, expressionForMood,
  headMotion, loopFor, morphInfluences, mouthMix, headScaleFor, ARM_CLIP_HEAD_SCALE,
} from "./faceRig";

const pub = (p: string) => path.join(__dirname, "..", "..", "..", "public", p);

/** The JSON chunk of a GLB (meshopt only compresses the binary buffers; the JSON is plain). */
function glbJson(file: string) {
  const b = fs.readFileSync(file);
  const len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString("utf8")) as { meshes: { extras?: { targetNames?: string[] }; primitives: { targets?: unknown[] }[] }[]; animations: { name: string }[] };
}

describe("files", () => {
  const gltf = glbJson(pub("3d/barfi.glb"));
  it("barfi.glb is the original mesh: no morph targets (the mouth is painted visemes)", () => {
    expect(gltf.meshes[0].primitives[0].targets ?? []).toHaveLength(0);
  });
  it("uses only Barfi's own hand-made clips (retargeted clips deformed the mesh)", () => {
    const clips = gltf.animations.map((a) => a.name);
    for (const c of ["talk_1", "talk_2", "listen_1", "happy_1"]) expect(clips).not.toContain(c);
    for (const c of ["encourage_1", "idle_1", "think_1"]) expect(clips).toContain(c);
  });
  it("has every clip family the tutor plays", () => {
    const clips = gltf.animations.map((a) => a.name);
    for (const l of Object.values(LOOKS)) {
      expect(clips.some((c) => c.startsWith(`${l.loop}_`))).toBe(true);
      if (l.enter) expect(clips.some((c) => c.startsWith(`${l.enter}_`))).toBe(true);
    }
  });
  it("ships the faces and the layer strips, and the layout fits the strips", () => {
    for (const f of TUTOR_FACES) expect(fs.existsSync(pub(`3d/faces/barfi-face-${f}.jpg`))).toBe(true);
    for (const layer of [FACE_LAYERS.mouth, FACE_LAYERS.eyes]) {
      const png = fs.readFileSync(pub(`3d/tutor/${layer.file}`));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(layer.size);
      expect(layer.cell * layer.slots.length).toBeLessThanOrEqual(layer.size[0]);
      for (const r of layer.rects) {
        const [x0, y0, x1, y1] = r.atlas;
        expect(x1).toBeGreaterThan(x0); expect(y1).toBeGreaterThan(y0); expect(x1).toBeLessThanOrEqual(FACE_LAYERS.atlas);
        expect(r.strip[0] + (x1 - x0)).toBeLessThanOrEqual(layer.cell);
        expect(r.strip[1] + (y1 - y0)).toBeLessThanOrEqual(layer.size[1]);
      }
    }
    for (const v of VISEMES) expect(FACE_LAYERS.mouth.slots).toContain(v);
  });
});

describe("expressions", () => {
  it("maps the conversation mood and the state to a face", () => {
    expect(expressionForMood("encourage")).toBe("encouraging");
    expect(expressionForMood(null)).toBe("neutral");
    expect(expressionFor("listening")).toBe("listening");
    expect(expressionFor("listening", "happy")).toBe("happy");
    expect(expressionFor("thinking", "happy")).toBe("thinking");
    expect(expressionFor("thinking", "confused")).toBe("confused");
    expect(expressionFor("speaking", "confused")).toBe("confused");
    expect(expressionFor("idle")).toBe("happy");
    for (const e of EXPRESSIONS) expect(LOOKS[e]).toBeTruthy();
  });
  it("body loop follows the state", () => {
    expect(loopFor("speaking", LOOKS.neutral)).toBe("encourage");
    expect(loopFor("listening", LOOKS.listening)).toBe("idle");
    expect(loopFor("thinking", LOOKS.thinking)).toBe("think");
    expect(loopFor("idle", LOOKS.happy)).toBe("idle");
  });
  it("listening perks the ears and tilts the head", () => {
    expect(LOOKS.listening.ears).toBe(1);
    expect(Math.abs(LOOKS.listening.head.roll)).toBeGreaterThan(0.05);
  });
});

describe("mouth", () => {
  it("is his own face's mouth when silent", () => {
    expect(mouthMix({ sil: 1 }).amount).toBe(0);
    expect(mouthMix({}).amount).toBe(0);
  });
  it("shows the viseme's drawn mouth while speaking, blending the top two", () => {
    const m = mouthMix({ aa: 0.7, O: 0.3 });
    expect(m).toMatchObject({ a: MOUTH_SLOT.aa, b: MOUTH_SLOT.O, amount: 1 });
    expect(m.mix).toBeCloseTo(0.3);
    const fade = mouthMix({ sil: 0.6, E: 0.4 });
    expect(fade.a).toBe(MOUTH_SLOT.E);
    expect(fade.amount).toBeCloseTo(0.4);
  });
  it("drives the matching morph targets", () => {
    const dict = { viseme_aa: 0, viseme_O: 1, viseme_PP: 2 };
    const out = morphInfluences({ aa: 0.5, O: 0.5, sil: 0 }, dict, [9, 9, 9]);
    expect(out).toEqual([0.5, 0.5, 0]);
    expect(morphInfluences({ sil: 1 }, dict, [1, 1, 1])).toEqual([0, 0, 0]);
    expect(morphInfluences({ PP: 1 }, dict, [0, 0, 0], 0.5)[2]).toBe(0.5);
  });
});

describe("blinks", () => {
  it("blinks every few seconds, briefly, and never on a wide-open vowel", () => {
    let r = 0.5;
    const clock = new BlinkClock(() => r, 0);
    let closedFrames = 0, blinks = 0, wasClosed = false;
    for (let t = 0; t < 20; t += 1 / 60) {
      const c = clock.update(t);
      if (c > 0.5) { closedFrames++; if (!wasClosed) blinks++; }
      wasClosed = c > 0.5;
    }
    expect(blinks).toBeGreaterThanOrEqual(3);
    expect(blinks).toBeLessThanOrEqual(9);
    expect(closedFrames / blinks).toBeLessThan(BLINK_S * 60);
    r = 0.99;
    const held = new BlinkClock(() => r, 0);
    for (let t = 0; t < 10; t += 1 / 60) expect(held.update(t, { open: 1 })).toBe(0);
  });
});

describe("head motion", () => {
  it("stays small and follows the jaw while speaking", () => {
    for (let t = 0; t < 30; t += 0.25) {
      for (const s of ["idle", "listening", "thinking", "speaking"] as const) {
        const p = headMotion(t, s, 1);
        expect(Math.abs(p.pitch) + Math.abs(p.yaw) + Math.abs(p.roll)).toBeLessThan(0.25);
      }
    }
    expect(headMotion(1, "speaking", 1).pitch).toBeGreaterThan(headMotion(1, "speaking", 0).pitch);
    expect(Math.abs(headMotion(3, "speaking", 1, true).yaw)).toBeLessThanOrEqual(Math.abs(headMotion(3, "speaking", 1).yaw) + 1e-9);
    expect(approach(0, 1, 1, 0.1)).toBeGreaterThan(0.99);
    expect(approach(0, 1, 0, 0.1)).toBe(0);
  });
});

describe("head pose while the hands are up", () => {
  it("scales the added head pose down only for clips that raise the hands", () => {
    expect(headScaleFor("encourage_3")).toBe(ARM_CLIP_HEAD_SCALE);
    expect(headScaleFor("cheer_1")).toBe(ARM_CLIP_HEAD_SCALE);
    expect(headScaleFor("idle_2")).toBe(1);
    expect(headScaleFor("think_1")).toBe(1);
    expect(headScaleFor(null)).toBe(1);
    expect(ARM_CLIP_HEAD_SCALE).toBeGreaterThan(0);
    expect(ARM_CLIP_HEAD_SCALE).toBeLessThan(1);
  });
});
