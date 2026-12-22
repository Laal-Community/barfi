// Barfi on the mountain trail, standing at the next lesson on a little drift of snow. When a new lesson opens he
// hops over to it from the last one (a real 3D move inside the scene: the GLBs have no walk cycle, so it is a cheerful
// hop rather than steps). Drawn by the shared renderer (hub.ts) with a higher budget weight than the scenery.
import { CircleGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import type { ViewSpec } from "./hub";
import type { HubCharacter } from "./hubCharacter";
import type { Mood } from "./moods";
import { Bin } from "./scenery";

export const HOP_SECONDS = 0.9;
/** Where Barfi is during his hop over (x from `dir` to 0, y an arc), t in seconds. */
export function hopAt(t: number, dir: number): { x: number; y: number } {
  const p = Math.min(1, Math.max(0, t / HOP_SECONDS));
  const e = 1 - (1 - p) ** 3;
  return { x: dir * 0.9 * (1 - e), y: Math.sin(p * Math.PI) * 0.35 };
}

export function createTrailBarfi(_r: WebGLRenderer, o: { lowEnd: boolean; calm: boolean; barfi: Promise<HubCharacter | null> }): ViewSpec & { arrive(dir: number): void; react(m: Mood): void } {
  const bin = new Bin();
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0xaebbd0, 2.1));
  const sun = new DirectionalLight(0xffffff, 1.8);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const shadow = new Mesh(bin.add(new CircleGeometry(0.26, 20)), bin.add(new MeshBasicMaterial({ color: 0x1d3150, transparent: true, opacity: 0.18, depthWrite: false })));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  scene.add(shadow);
  const stand = new Group();
  scene.add(stand);
  const camera = new PerspectiveCamera(30, 0.8, 0.05, 20);
  const fit = (aspect: number) => {
    const need = Math.max(1.25, 1.25 * 0.8 / Math.max(0.4, aspect));
    const dist = need / 2 / Math.tan((camera.fov * Math.PI) / 360) + 0.3;
    camera.position.set(0, 0.62, dist);
    camera.lookAt(0, 0.55, 0);
    camera.updateProjectionMatrix();
  };
  fit(0.8);
  let barfi: HubCharacter | null = null, gone = false, hop = -1, dir = 1;
  void o.barfi.then((b) => {
    if (gone) { b?.dispose(); return; }
    if (!b) return;
    barfi = b;
    stand.add(b.root);
    stand.rotation.y = 0.12;
  });
  return {
    scene, camera, animated: !o.calm, priority: 3,
    tick(dt) {
      if (hop >= 0) {
        hop += dt;
        const p = hopAt(hop, dir);
        stand.position.set(p.x, p.y, 0);
        shadow.position.x = p.x;
        shadow.scale.setScalar(1 - p.y * 0.8);
        if (hop >= HOP_SECONDS) { hop = -1; stand.position.set(0, 0, 0); shadow.position.x = 0; shadow.scale.setScalar(1); barfi?.play("wave", false); }
      }
      barfi?.update(dt);
    },
    resize(w, h) { fit(w / h); },
    arrive(d) { if (o.calm || !barfi) return; dir = d; hop = 0; barfi.play("cheer", false); },
    react(m) { barfi?.play(m, false); },
    dispose() { gone = true; barfi?.dispose(); bin.dispose(); },
  };
}
