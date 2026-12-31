// Barfi's shop outfits on the 3D model (barfi.glb): the same accessory ids as the drawn Barfi (mascot/accessories.ts).
//
//   head  pakol, karakul        built from simple shapes, fixed to the Head bone (they follow every nod)
//   eyes  glasses-round         two rings and a bridge on the Head bone
//   neck  scarf-red, scarf-atlas  his own teal scarf recoloured in his texture (no extra mesh)
//   body  waistcoat, chapan     painted onto his torso (and arms and legs for the chapan) in his texture, so it
//                               bends with every clip
//   held  kite                  a small kite with a tail, fixed to the right hand
//
// Positions are in the model's space at the first frame of idle (Barfi is about 1 unit tall, head 0.52 to 1.0).
// Everything built here is owned by one stage and freed with it; the parsed model is never changed.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial,
  SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, type Object3D, type SkinnedMesh, type Texture,
} from "three";

export type OutfitSlot = "head" | "eyes" | "neck" | "body" | "held";
/** The accessory ids the 3D Barfi can wear, by slot (unknown ids are ignored). */
export const OUTFIT_3D: Record<string, OutfitSlot> = {
  pakol: "head", karakul: "head", "glasses-round": "eyes", "scarf-red": "neck", "scarf-atlas": "neck", "scarf-super": "neck",
  waistcoat: "body", chapan: "body", kite: "held",
};

/** One accessory per slot, the last one wins (the same rule as the drawn Barfi). */
export function outfit3d(ids: readonly string[] = []): Partial<Record<OutfitSlot, string>> {
  const o: Partial<Record<OutfitSlot, string>> = {};
  for (const id of ids) { const slot = OUTFIT_3D[id]; if (slot) o[slot] = id; }
  return o;
}

const bone = (model: Object3D, name: string) => model.getObjectByName(`mixamorig${name}`) ?? model.getObjectByName(`mixamorig:${name}`);
const std = (color: string, rough = 0.85, extra: Partial<MeshStandardMaterial> = {}) => Object.assign(new MeshStandardMaterial({ color, roughness: rough, metalness: 0 }), extra);

// ---------- head and eyes ----------
function pakol(): Group {
  const g = new Group();
  const wool = std("#c9b089", 0.95), shade = std("#a98f68", 0.95);
  const crown = new Mesh(new CylinderGeometry(0.135, 0.15, 0.05, 40), wool);
  crown.scale.set(1, 1, 0.92); crown.position.y = 0.045;
  const top = new Mesh(new SphereGeometry(0.135, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), wool);
  top.scale.set(1, 0.18, 0.92); top.position.y = 0.07;
  const roll = new Mesh(new TorusGeometry(0.15, 0.035, 16, 48), shade);
  roll.rotation.x = Math.PI / 2; roll.scale.set(1, 0.92, 1); roll.position.y = 0.02;
  g.add(crown, top, roll);
  return g;
}

function karakul(): Group {
  // the folded "boat" cap of tight grey curls: a squashed cylinder with a dip along the top, bumpy all over
  const g = new Group();
  const fur = std("#5b5f66", 1), dark = std("#43464c", 1);
  const body = new Mesh(new CylinderGeometry(0.115, 0.13, 0.11, 40, 1), fur);
  body.scale.set(1.15, 1, 0.78); body.position.y = 0.055;
  const fold = new Mesh(new CylinderGeometry(0.012, 0.012, 0.25, 8), dark);
  fold.rotation.z = Math.PI / 2; fold.position.set(0, 0.112, 0); fold.scale.set(1, 1, 1);
  g.add(body, fold);
  // curls
  const curl = new SphereGeometry(0.013, 8, 6);
  for (let ring = 0; ring < 4; ring++) {
    const y = 0.02 + ring * 0.028, n = 30;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.12, r = 0.13 - ring * 0.006;
      const c = new Mesh(curl, i % 2 ? fur : dark);
      c.position.set(Math.cos(a) * r * 1.15, y, Math.sin(a) * r * 0.78);
      g.add(c);
    }
  }
  return g;
}

function glasses(): Group {
  const g = new Group();
  const metal = std("#3a3f4d", 0.35, { metalness: 0.6 });
  const glass = std("#dfeefa", 0.1, { transparent: true, opacity: 0.22, depthWrite: false });
  const ringGeo = new TorusGeometry(0.052, 0.008, 12, 40), lensGeo = new CylinderGeometry(0.05, 0.05, 0.003, 32);
  for (const s of [-1, 1]) {
    const ring = new Mesh(ringGeo, metal); ring.position.x = s * 0.072;
    const lens = new Mesh(lensGeo, glass); lens.rotation.x = Math.PI / 2; lens.position.x = s * 0.072;
    const arm = new Mesh(new CylinderGeometry(0.005, 0.005, 0.16, 8), metal);
    arm.rotation.x = Math.PI / 2; arm.position.set(s * 0.122, 0.01, -0.08);
    g.add(ring, lens, arm);
  }
  const bridge = new Mesh(new TorusGeometry(0.02, 0.006, 8, 16, Math.PI), metal);
  bridge.position.y = 0.004;
  g.add(bridge);
  return g;
}

// ---------- held ----------
function kite(): Group {
  const g = new Group();
  const shape = new BufferGeometry();
  // a diamond kite in four coloured panels, facing the camera, held up and to the side on a short string
  const t = [0, 0.16, 0], b = [0, -0.16, 0], l = [-0.11, 0.04, 0], r = [0.11, 0.04, 0], c = [0, 0.04, 0.004];
  const tri = (a: number[], bb: number[], cc: number[]) => [...a, ...bb, ...cc];
  shape.setAttribute("position", new BufferAttribute(new Float32Array([...tri(t, l, c), ...tri(t, c, r), ...tri(c, l, b), ...tri(c, b, r)]), 3));
  const cols = [["#e63946"], ["#ffd166"], ["#118ab2"], ["#06d6a0"]].flatMap(([h]) => { const k = new Color(h); return [k.r, k.g, k.b, k.r, k.g, k.b, k.r, k.g, k.b]; });
  shape.setAttribute("color", new BufferAttribute(new Float32Array(cols), 3));
  shape.computeVertexNormals();
  const sail = new Mesh(shape, new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: DoubleSide }));
  const spar = std("#7a5230", 0.8);
  const v = new Mesh(new CylinderGeometry(0.004, 0.004, 0.32, 6), spar); v.position.z = 0.006;
  const h = new Mesh(new CylinderGeometry(0.004, 0.004, 0.22, 6), spar); h.rotation.z = Math.PI / 2; h.position.set(0, 0.04, 0.006);
  const kiteBody = new Group(); kiteBody.add(sail, v, h);
  // tail: little bows down from the bottom tip
  const bow = new SphereGeometry(0.012, 8, 6), bowMats = [std("#e63946", 0.7), std("#ffd166", 0.7)];
  for (let i = 0; i < 5; i++) { const k = new Mesh(bow, bowMats[i % 2]); k.scale.set(1.6, 0.7, 0.7); k.position.set(Math.sin(i * 1.3) * 0.02, -0.18 - i * 0.04, 0); kiteBody.add(k); }
  kiteBody.position.set(-0.11, 0.27, -0.02); kiteBody.rotation.z = 0.35;
  // string from the paw to the kite
  const from = new Vector3(0, 0, 0), to = new Vector3(-0.11, 0.19, -0.02);
  const len = from.distanceTo(to);
  const string = new Mesh(new CylinderGeometry(0.0018, 0.0018, len, 5), std("#f5f0e6", 0.9));
  string.position.copy(from).add(to).multiplyScalar(0.5);
  string.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize());
  g.add(kiteBody, string);
  return g;
}

/** Adds a rigid accessory at a world position (model space, idle pose) and fixes it to a bone so it follows the rig. */
function fixTo(target: Object3D | undefined, obj: Object3D, at: Vector3, model: Object3D) {
  if (!target) return;
  model.add(obj);
  obj.position.copy(at);
  model.updateMatrixWorld(true);
  target.attach(obj);
}

// ---------- neck and body: painted into his own texture ----------
// The scarf is recoloured (his teal scarf, found by its hue) and the waistcoat or chapan is painted onto his torso
// (and arms and legs for the chapan) by drawing each body triangle into texture space, so the cloth bends with every
// clip at no extra cost. The same paint goes on every face texture (faceController swaps them during clips).
// never painted: his head and ears, paws, feet and tail (and the arms for the sleeveless waistcoat)
const BARE = ["Head", "LeftEar", "RightEar", "Neck", "LeftHand", "RightHand", "LeftLeg", "RightLeg", "LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase", "Tail1", "Tail2", "Tail3", "Tail4", "Tail5"];
const ARMS = ["LeftArm", "RightArm", "LeftForeArm", "RightForeArm"];
const CX = -0.004; // the middle of his chest, model space
type Rgb = [number, number, number];
type Garment = "waistcoat" | "chapan";
const CLOTH: Record<Garment, { base: Rgb[]; trim: Rgb }> = {
  waistcoat: { base: [[150, 28, 38]], trim: [222, 172, 52] },
  // the classic striped chapan: deep green and plum with thin gold and blue lines
  chapan: { base: [[40, 96, 62], [40, 96, 62], [206, 164, 52], [96, 40, 104], [96, 40, 104], [44, 78, 140]], trim: [222, 172, 52] },
};

/** What a point on his body (model space, rest pose) wears: 0 nothing, 1 the gold trim, 2+ a cloth colour. */
export function clothAt(id: Garment, x: number, y: number, z: number): number {
  if (y > 0.53) return 0;
  if (y < (id === "waistcoat" ? 0.255 : 0.13)) return 0;
  const dx = Math.abs(x - CX);
  const open = id === "waistcoat" ? 0.03 + (0.52 - y) * 0.16 : 0.012 + (0.52 - y) * 0.05;
  if (z > 0.1 && dx < open) return 0;
  if (z > 0.1 && dx < open + 0.014) return 1;
  if (id === "waistcoat" && y < 0.27) return 1; // the hem
  return id === "chapan" ? 2 + (Math.floor((x + 1) * 90) % CLOTH.chapan.base.length) : 2;
}

/** Per texel: 0 untouched, else clothAt()'s answer. Built once per body geometry, garment and texture size. */
const masks = new Map<string, Uint8Array>();
function clothMask(body: SkinnedMesh, id: Garment, w: number, h: number): Uint8Array {
  const key = `${body.geometry.uuid}:${id}:${w}x${h}`;
  const hit = masks.get(key);
  if (hit) return hit;
  const geo = body.geometry;
  const pos = geo.getAttribute("position"), uv = geo.getAttribute("uv"), ji = geo.getAttribute("skinIndex"), jw = geo.getAttribute("skinWeight");
  const index = geo.getIndex();
  const m = new Uint8Array(w * h);
  masks.set(key, m);
  if (!pos || !uv || !ji || !jw || !index) return m;
  const names = body.skeleton.bones.map((b) => b.name.replace(/^mixamorig:?/, ""));
  const bare = new Set((id === "chapan" ? BARE : [...BARE, ...ARMS]).map((n) => names.indexOf(n)).filter((i) => i >= 0));
  const owner = (i: number) => { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const x = jw.getComponent(i, k); if (x > bw) { bw = x; best = ji.getComponent(i, k); } } return best; };
  const P = new Float32Array(pos.count * 3), v = new Vector3();
  for (let i = 0; i < pos.count; i++) { body.getVertexPosition(i, v); v.applyMatrix4(body.matrixWorld); v.toArray(P, i * 3); }
  for (let t = 0; t < index.count; t += 3) {
    const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2);
    if (bare.has(owner(a)) || bare.has(owner(b)) || bare.has(owner(c))) continue;
    const ux = [uv.getX(a) * w, uv.getX(b) * w, uv.getX(c) * w], uy = [uv.getY(a) * h, uv.getY(b) * h, uv.getY(c) * h];
    const x0 = Math.max(0, Math.floor(Math.min(ux[0], ux[1], ux[2])) - 1), x1 = Math.min(w - 1, Math.ceil(Math.max(ux[0], ux[1], ux[2])) + 1);
    const y0 = Math.max(0, Math.floor(Math.min(uy[0], uy[1], uy[2])) - 1), y1 = Math.min(h - 1, Math.ceil(Math.max(uy[0], uy[1], uy[2])) + 1);
    const d = (uy[1] - uy[2]) * (ux[0] - ux[2]) + (ux[2] - ux[1]) * (uy[0] - uy[2]);
    if (Math.abs(d) < 1e-9) continue;
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const sx = px + 0.5, sy = py + 0.5;
      const l0 = ((uy[1] - uy[2]) * (sx - ux[2]) + (ux[2] - ux[1]) * (sy - uy[2])) / d;
      const l1 = ((uy[2] - uy[0]) * (sx - ux[2]) + (ux[0] - ux[2]) * (sy - uy[2])) / d;
      const l2 = 1 - l0 - l1;
      const e = -0.15; // a little past the edges, so seams don't show
      if (l0 < e || l1 < e || l2 < e) continue;
      const k = clothAt(id,
        l0 * P[a * 3] + l1 * P[b * 3] + l2 * P[c * 3],
        l0 * P[a * 3 + 1] + l1 * P[b * 3 + 1] + l2 * P[c * 3 + 1],
        l0 * P[a * 3 + 2] + l1 * P[b * 3 + 2] + l2 * P[c * 3 + 2]);
      if (k) m[py * w + px] = k;
    }
  }
  return m;
}

/** Barfi's teal scarf, by hue (about 150 to 200 degrees, clearly coloured). */
export function isTeal(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), dl = max - min;
  if (max < 25 || dl < 28 || max === r) return false;
  const hh = (max === g ? (b - r) / dl + 2 : (r - g) / dl + 4) * 60;
  return hh >= 150 && hh <= 200;
}

type Img = CanvasImageSource & { width: number; height: number };
/** Paints the outfit onto one of Barfi's texture images (the body texture or a face texture). */
export type Painter = (img: Img) => HTMLCanvasElement | null;

const painted = new Map<string, WeakMap<object, HTMLCanvasElement>>();
function painter(body: SkinnedMesh, neck: string | undefined, garment: Garment | undefined): Painter | null {
  if (typeof document === "undefined" || (!neck && !garment)) return null;
  const atlas: Rgb[] = [[214, 40, 120], [245, 196, 50], [40, 90, 190], [200, 30, 50]];
  const key = `${body.geometry.uuid}:${neck ?? ""}:${garment ?? ""}`;
  const done = painted.get(key) ?? painted.set(key, new WeakMap()).get(key)!;
  return (img) => {
    const hit = done.get(img);
    if (hit) return hit;
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height), d = data.data;
    const mask = garment ? clothMask(body, garment, c.width, c.height) : null;
    const cloth = garment ? CLOTH[garment] : null;
    for (let p = 0, i = 0; p < c.width * c.height; p++, i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (isTeal(r, g, b)) {
        if (!neck) continue;
        const px = p % c.width, py = (p / c.width) | 0;
        const [tr, tg, tb] = neck === "scarf-red" ? [205, 38, 48]
          : neck === "scarf-super" ? (Math.floor((py + px * 0.25) / 7) % 4 === 0 ? [255, 196, 77] : [29, 58, 107])
          : atlas[Math.floor((px + py * 0.6) / 9) % atlas.length];
        const k = Math.min(1.3, Math.max(r, g, b) / 255 / 0.5);
        d[i] = Math.min(255, tr * k); d[i + 1] = Math.min(255, tg * k); d[i + 2] = Math.min(255, tb * k);
        continue;
      }
      const k = mask ? mask[p] : 0;
      if (!k || !cloth) continue;
      const [tr, tg, tb] = k === 1 ? cloth.trim : cloth.base[k - 2];
      // keep his own shading; his spots show through faintly, like a woven pattern
      const shade = 0.72 + 0.38 * ((r + g + b) / 765);
      d[i] = Math.min(255, tr * shade); d[i + 1] = Math.min(255, tg * shade); d[i + 2] = Math.min(255, tb * shade);
    }
    ctx.putImageData(data, 0, 0);
    done.set(img, c);
    return c;
  };
}

/** A texture made from a painted image, set up like the one it replaces. */
export function paintedTexture(src: Texture, paint: Painter): Texture | null {
  const img = src.image as Img | undefined;
  if (!img?.width) return null;
  const c = paint(img);
  if (!c) return null;
  const t = new CanvasTexture(c);
  t.flipY = src.flipY; t.colorSpace = SRGBColorSpace; t.wrapS = src.wrapS; t.wrapT = src.wrapT;
  t.magFilter = src.magFilter; t.minFilter = src.minFilter; t.channel = src.channel; t.anisotropy = src.anisotropy;
  return t;
}

export interface Dressed {
  /** Paints the scarf and the garment onto a texture image (null when the outfit has neither). */
  paint: Painter | null;
  dispose(): void;
}

/**
 * Puts the outfit on one stage's copy of Barfi. Call it with the model posed at its rest frame (the first frame of
 * idle), before the clips start. Hats, glasses and the kite are added and fixed to their bones; the scarf and the
 * garment are painted: the body texture here, the face textures through `paint` (faceController). Returns a handle
 * that takes it all off again and frees what it built.
 */
export function dressBarfi(model: Object3D, ids: readonly string[]): Dressed {
  const want = outfit3d(ids);
  const added: Object3D[] = [];
  let body: SkinnedMesh | undefined;
  model.traverse((o) => { if (!body && (o as SkinnedMesh).isSkinnedMesh) body = o as SkinnedMesh; });
  model.updateMatrixWorld(true);
  const head = bone(model, "Head"), hand = bone(model, "RightHand");
  const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

  if (want.head) {
    const hat = want.head === "pakol" ? pakol() : karakul();
    hat.rotation.x = -0.12;
    fixTo(head, hat, at(-0.02, want.head === "pakol" ? 0.9 : 0.885, 0.06), model);
    added.push(hat);
  }
  if (want.eyes) {
    const g = glasses();
    fixTo(head, g, at(-0.018, 0.79, 0.285), model);
    added.push(g);
  }
  if (want.held) {
    const k = kite();
    fixTo(hand, k, at(-0.245, 0.245, 0.09), model);
    added.push(k);
  }

  const paint = body ? painter(body, want.neck, want.body as Garment | undefined) : null;
  let restore: (() => void) | null = null;
  if (paint && body) {
    const mat = body.material as MeshStandardMaterial;
    const tex = mat.map ? paintedTexture(mat.map, paint) : null;
    if (tex) {
      // this stage's own copy of the material: the parsed model (shared by every stage) keeps his plain look
      const mine = mat.clone(); mine.map = tex;
      body.material = mine;
      const b = body;
      restore = () => { b.material = mat; mine.dispose(); tex.dispose(); };
    }
  }

  return {
    paint,
    dispose() {
      restore?.();
      for (const o of added) {
        o.removeFromParent();
        o.traverse((x) => { const m = x as Mesh; if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((mm) => mm.dispose()); } });
      }
    },
  };
}
