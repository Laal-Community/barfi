// The profile's trophy shelf: a wooden shelf made in code with the learner's certificates (framed, cream paper with
// a red seal), badges (gold medals; the ones still to win stand as plain pewter discs) and the outfits they own
// (a pakol, a karakul cap, a scarf, round glasses, a waistcoat, a chapan, a kite), each a small 3D object.
// Three zones, laid out start to end: certificates, badges, outfits; their taps live in the page (Profile.tsx).
// Drawn by the shared renderer (hub.ts).
import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshLambertMaterial,
  PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, TorusGeometry, type Material, type WebGLRenderer,
} from "three";
import type { ViewSpec } from "./hub";
import { Bin } from "./scenery";

export interface ShelfContent {
  certificates: number;
  badges: { earned: number; total: number };
  /** Owned outfit accessory ids (pakol, karakul, scarf-red, ...). */
  outfits: readonly string[];
  /** Right-to-left page: the first zone (certificates) sits on the right. */
  rtl: boolean;
}

/** The three zones' centres across the shelf, as fractions of its width from the start side. */
export const SHELF_ZONES = [1 / 6, 1 / 2, 5 / 6] as const;
const SHELF_W = 6;

function woodTexture(bin: Bin): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 128; c.height = 16;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#8a5a33"; g.fillRect(0, 0, 128, 16);
  for (let i = 0; i < 14; i++) {
    g.strokeStyle = i % 2 ? "rgba(60,32,14,.28)" : "rgba(255,214,160,.14)";
    g.lineWidth = 1;
    g.beginPath(); const y = 1 + i; g.moveTo(0, y);
    for (let x = 0; x <= 128; x += 16) g.lineTo(x, y + Math.sin(x * 0.07 + i) * 0.8);
    g.stroke();
  }
  const t = bin.add(new CanvasTexture(c));
  t.colorSpace = SRGBColorSpace;
  return t;
}

const lambert = (bin: Bin, color: number, extra: Partial<{ emissive: number }> = {}) => bin.add(new MeshLambertMaterial({ color, ...(extra.emissive ? { emissive: new Color(extra.emissive) } : {}) }));

function certificate(bin: Bin, ghost: boolean): Group {
  const g = new Group();
  const frame = new Mesh(bin.add(new BoxGeometry(0.78, 1, 0.06)), lambert(bin, ghost ? 0xb9c2d0 : 0xc9a04a));
  const paper = new Mesh(bin.add(new PlaneGeometry(0.64, 0.84)), lambert(bin, ghost ? 0xe9edf3 : 0xf7efdc));
  paper.position.z = 0.032;
  g.add(frame, paper);
  if (!ghost) {
    const band = new Mesh(bin.add(new PlaneGeometry(0.64, 0.08)), lambert(bin, 0xb0262e));
    band.position.set(0, 0.28, 0.034);
    const seal = new Mesh(bin.add(new CylinderGeometry(0.09, 0.09, 0.03, 16)), lambert(bin, 0xb0262e));
    seal.rotation.x = Math.PI / 2; seal.position.set(0.16, -0.28, 0.05);
    for (const y of [0.1, 0.02, -0.06]) { const line = new Mesh(bin.add(new PlaneGeometry(0.42, 0.025)), lambert(bin, 0xc9b892)); line.position.set(0, y, 0.034); g.add(line); }
    g.add(band, seal);
  }
  g.rotation.x = -0.12;
  return g;
}

function medal(bin: Bin, earned: boolean): Group {
  const g = new Group();
  const disc = new Mesh(bin.add(new CylinderGeometry(0.2, 0.2, 0.05, 24)), lambert(bin, earned ? 0xe0b13c : 0x9aa3b2, earned ? { emissive: 0x2a1800 } : {}));
  disc.rotation.x = Math.PI / 2;
  const rim = new Mesh(bin.add(new TorusGeometry(0.2, 0.022, 8, 28)), lambert(bin, earned ? 0xc7922a : 0x858e9e));
  const ribbon = new Mesh(bin.add(new BoxGeometry(0.16, 0.26, 0.02)), lambert(bin, earned ? 0x2f6fb4 : 0xb8c0cc));
  ribbon.position.y = 0.3;
  g.add(ribbon, disc, rim);
  if (earned) { const star = new Mesh(bin.add(new CylinderGeometry(0.09, 0.09, 0.06, 5)), lambert(bin, 0xfff0b8)); star.rotation.x = Math.PI / 2; star.position.z = 0.02; g.add(star); }
  // a small stand
  const stand = new Mesh(bin.add(new BoxGeometry(0.22, 0.05, 0.12)), lambert(bin, 0x5b4030));
  stand.position.y = -0.24;
  g.add(stand);
  return g;
}

/** A tiny 3D version of each outfit (made in code, no model files). Unknown ids get a folded cloth. */
function outfitObject(bin: Bin, id: string): Group {
  const g = new Group();
  const add = (m: Mesh) => { g.add(m); return m; };
  if (id === "pakol") {
    add(new Mesh(bin.add(new CylinderGeometry(0.24, 0.26, 0.12, 20)), lambert(bin, 0xc8b08a))).position.y = 0.06;
    const roll = add(new Mesh(bin.add(new TorusGeometry(0.25, 0.07, 10, 24)), lambert(bin, 0xb59a72)));
    roll.rotation.x = Math.PI / 2; roll.position.y = 0.04;
    add(new Mesh(bin.add(new CylinderGeometry(0.24, 0.24, 0.04, 20)), lambert(bin, 0xd4bf9c))).position.y = 0.13;
  } else if (id === "karakul") {
    const cap = add(new Mesh(bin.add(new CylinderGeometry(0.2, 0.24, 0.22, 7)), lambert(bin, 0x3b3a40)));
    cap.position.y = 0.11;
  } else if (id.startsWith("scarf")) {
    const color = id === "scarf-red" ? 0xd0464f : id === "scarf-atlas" ? 0x7a3fa0 : 0x3d9a94;
    const ring = add(new Mesh(bin.add(new TorusGeometry(0.2, 0.07, 8, 20)), lambert(bin, color)));
    ring.rotation.x = Math.PI / 2.4; ring.position.y = 0.08;
    const tail = add(new Mesh(bin.add(new BoxGeometry(0.1, 0.24, 0.04)), lambert(bin, color)));
    tail.position.set(0.12, 0.06, 0.18); tail.rotation.z = 0.3;
  } else if (id === "glasses-round") {
    for (const x of [-0.12, 0.12]) { const l = add(new Mesh(bin.add(new TorusGeometry(0.09, 0.015, 8, 24)), lambert(bin, 0x2b2f3a))); l.position.set(x, 0.14, 0); }
    add(new Mesh(bin.add(new BoxGeometry(0.08, 0.015, 0.015)), lambert(bin, 0x2b2f3a))).position.y = 0.15;
  } else if (id === "waistcoat" || id === "chapan") {
    const body = add(new Mesh(bin.add(new CylinderGeometry(0.16, 0.22, 0.36, 8)), lambert(bin, id === "chapan" ? 0x3c6e4a : 0x7a2e2e)));
    body.position.y = 0.18;
    if (id === "chapan") for (const y of [0.08, 0.18, 0.28]) { const s = add(new Mesh(bin.add(new TorusGeometry(0.19 - y * 0.12, 0.012, 6, 20)), lambert(bin, 0xd8b04a))); s.rotation.x = Math.PI / 2; s.position.y = y; }
  } else if (id === "kite") {
    const k = add(new Mesh(bin.add(new CylinderGeometry(0.22, 0.22, 0.02, 4)), lambert(bin, 0xe0533c)));
    k.rotation.x = Math.PI / 2; k.position.y = 0.28; k.scale.set(0.8, 1, 1.2);
    const tail = add(new Mesh(bin.add(new BoxGeometry(0.015, 0.3, 0.015)), lambert(bin, 0x2b2f3a)));
    tail.position.y = 0.04;
  } else {
    add(new Mesh(bin.add(new BoxGeometry(0.34, 0.1, 0.24)), lambert(bin, 0x5a7fb0))).position.y = 0.05;
  }
  return g;
}

export function createShelf(_r: WebGLRenderer, c: ShelfContent, o: { calm: boolean }): ViewSpec & { items: Group[] } {
  const bin = new Bin();
  const scene = new Scene();
  scene.add(new HemisphereLight(0xfff6e8, 0x6a5a4a, 1.7));
  const key = new DirectionalLight(0xffffff, 1.6);
  key.position.set(2, 4, 5);
  scene.add(key);
  const wood = woodTexture(bin);
  const woodMat = bin.add(new MeshLambertMaterial({ color: 0xffffff, map: wood })) as Material;
  const plank = new Mesh(bin.add(new BoxGeometry(SHELF_W, 0.14, 0.9)), woodMat);
  plank.position.set(0, 0, 0);
  scene.add(plank);
  const lip = new Mesh(bin.add(new BoxGeometry(SHELF_W, 0.08, 0.06)), lambert(bin, 0x6e4526));
  lip.position.set(0, -0.02, 0.46);
  scene.add(lip);
  for (const x of [-SHELF_W / 2 + 0.5, SHELF_W / 2 - 0.5]) {
    const br = new Mesh(bin.add(new BoxGeometry(0.1, 0.4, 0.6)), lambert(bin, 0x5b3a20));
    br.position.set(x, -0.26, -0.1);
    scene.add(br);
  }
  const zoneX = (i: number) => (SHELF_ZONES[i] - 0.5) * SHELF_W * (c.rtl ? -1 : 1);
  const items: Group[] = [];
  // certificates: up to three frames leaning back, a dashed ghost frame when there are none yet
  const certs = new Group();
  const n = Math.min(3, c.certificates);
  if (!n) certs.add(certificate(bin, true));
  for (let i = 0; i < n; i++) { const f = certificate(bin, false); f.position.set((i - (n - 1) / 2) * 0.3, 0, -i * 0.12); f.rotation.y = (i - (n - 1) / 2) * -0.18; certs.add(f); }
  certs.position.set(zoneX(0), 0.57, -0.05);
  // badges: the earned ones (up to five) in gold, then pewter places for the rest (to five in all)
  const badges = new Group();
  const shown = Math.min(5, Math.max(3, c.badges.total ? 5 : 3));
  for (let i = 0; i < shown; i++) {
    const m = medal(bin, i < c.badges.earned);
    const row = i < 3 ? 0 : 1;
    m.position.set(((i % 3) - 1) * 0.42 + (row ? 0.21 : 0), 0.3, row ? -0.22 : 0.12);
    badges.add(m);
  }
  badges.position.set(zoneX(1), 0, 0);
  // outfits: each owned one, side by side (at most four), or a folded cloth when none is owned yet
  const outfits = new Group();
  const ids = c.outfits.slice(0, 4);
  (ids.length ? ids : ["none"]).forEach((id, i, all) => {
    const ob = outfitObject(bin, id);
    ob.position.set((i - (all.length - 1) / 2) * 0.46, 0.07, (i % 2) * -0.18);
    ob.rotation.y = 0.4;
    if (!ids.length) ob.scale.setScalar(0.9);
    outfits.add(ob);
  });
  outfits.position.set(zoneX(2), 0, 0.05);
  for (const g of [certs, badges, outfits]) g.scale.setScalar(1.3);
  certs.position.y = 0.72;
  scene.add(certs, badges, outfits);
  items.push(certs, badges, outfits);

  const camera = new PerspectiveCamera(28, 2.6, 0.1, 30);
  const fit = (aspect: number) => {
    const half = (camera.fov * Math.PI) / 360;
    const wide = SHELF_W - 0.3, tall = 1.6;
    const need = Math.max(tall, wide / aspect);
    camera.position.set(0, 1.0, need / 2 / Math.tan(half) + 0.4);
    camera.lookAt(0, 0.38, 0);
    camera.updateProjectionMatrix();
  };
  fit(2.6);
  return {
    scene, camera, animated: !o.calm, priority: 1, items,
    tick(_dt, t) {
      // a slow, gentle turn of each zone's pieces so they read as objects
      badges.children.forEach((m, i) => { m.rotation.y = Math.sin(t * 0.8 + i) * 0.35; });
      outfits.rotation.y = Math.sin(t * 0.5) * 0.25;
      certs.position.y = 0.72 + Math.sin(t * 1.1) * 0.006;
    },
    resize(w, h) { fit(w / h); },
    dispose() { bin.dispose(); },
  };
}
