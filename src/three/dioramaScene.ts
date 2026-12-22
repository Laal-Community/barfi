// The living Home scene: a small 3D mountain diorama with Barfi standing in the snow. The sky follows Kabul local
// time (sky.ts, from the server-anchored clock), stars come out at night, and the snowfall grows with the streak.
// Everything but Barfi is made in code (scenery.ts). Drawn by the shared renderer (hub.ts).
import { Color, DirectionalLight, Fog, Group, HemisphereLight, PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import type { ViewSpec } from "./hub";
import { Bin, glowDisc, mountain, pine, rng, skyBackdrop, snowField, snowfall } from "./scenery";
import { kabulHour, skyAt, snowFor } from "./sky";
import type { HubCharacter } from "./hubCharacter";
import type { Mood } from "./moods";

export interface DioramaOptions {
  streak: number;
  /** The trusted clock (lib/clock now()). */
  now: () => number;
  lowEnd: boolean;
  calm: boolean;
  dpr: number;
  /** Barfi, or null when his 3D isn't here (the APK still downloading it, no model): the scenery alone. */
  barfi: Promise<HubCharacter | null>;
  /** Barfi has arrived (or not): the owner can drop its waiting state. */
  onBarfi?(ok: boolean): void;
}

export interface DioramaHandle extends ViewSpec {
  react(mood: Mood): void;
  setStreak(streak: number): void;
}

export function createDiorama(_renderer: WebGLRenderer, o: DioramaOptions): DioramaHandle {
  const bin = new Bin();
  const r = rng(7);
  const scene = new Scene();
  const fogColor = new Color();
  scene.fog = new Fog(fogColor, 9, 30);
  const camera = new PerspectiveCamera(32, 2, 0.1, 60);
  const aim = { y: 1.05 };

  const sky = skyBackdrop(bin, r, 70, 26);
  sky.group.position.set(0, -2, -24);
  scene.add(sky.group);
  const sunDisc = glowDisc(bin, 0xfff1cf, 3.4);
  scene.add(sunDisc);

  // three ranges of peaks, far to near: the far ones pale with distance (fog), the near ones crisp
  const ranges = new Group();
  const far = [[-9, -16, 3.6, 5.2], [-3, -18, 4.2, 6.6], [4, -17, 3.9, 5.8], [10, -15, 3.4, 4.6]];
  const mid = [[-6.5, -10, 2.6, 3.4], [0.5, -11, 3.1, 4.4], [6.5, -10, 2.5, 3.2]];
  const near = [[-4.6, -5.5, 1.6, 1.9], [4.8, -5.8, 1.8, 2.1]];
  for (const [x, z, rad, h] of far) { const m = mountain(bin, r, { radius: rad, height: h, snowLine: 0.42, rock: 0x6d7c95 }); m.position.set(x, -0.2, z); ranges.add(m); }
  for (const [x, z, rad, h] of mid) { const m = mountain(bin, r, { radius: rad, height: h, snowLine: 0.5, rock: 0x5b6a80 }); m.position.set(x, -0.2, z); m.rotation.y = r() * 3; ranges.add(m); }
  for (const [x, z, rad, h] of near) { const m = mountain(bin, r, { radius: rad, height: h, snowLine: 0.55, rock: 0x56606f }); m.position.set(x, -0.1, z); m.rotation.y = r() * 3; ranges.add(m); }
  scene.add(ranges);

  const ground = snowField(bin, r, 30, 16, 0xe4edf8);
  ground.position.set(0, 0, -2);
  scene.add(ground);
  for (const [x, z, s] of [[-2.7, -0.6, 0.95], [-3.4, -1.6, 1.15], [2.9, -0.9, 1.05], [3.6, -2.2, 1.3], [-1.9, -2.6, 0.8]]) {
    const p = pine(bin); p.position.set(x, 0, z); p.scale.setScalar(s); p.rotation.y = r() * 6; scene.add(p);
  }

  const hemi = new HemisphereLight(0xffffff, 0x9fb0cc, 1);
  const key = new DirectionalLight(0xffffff, 1);
  key.position.set(3, 6, 4);
  scene.add(hemi, key);

  // the snowfall, rebuilt when the streak moves to a new intensity
  let snow = snowfall(bin, r, snowFor(o.streak, o.lowEnd).flakes, { w: 10, h: 5, d: 6 }, snowFor(o.streak, o.lowEnd));
  snow.points.position.set(0, 0, -1);
  scene.add(snow.points);
  let snowBin: Bin | null = null;
  let flakes = snowFor(o.streak, o.lowEnd).flakes;

  let barfi: HubCharacter | null = null;
  let gone = false;
  const stand = new Group();
  stand.position.set(0.1, 0, 2.2);
  stand.rotation.y = -0.18;
  scene.add(stand);
  void o.barfi.then((b) => {
    if (gone) { b?.dispose(); return; }
    o.onBarfi?.(!!b);
    if (!b) return;
    barfi = b;
    b.root.scale.multiplyScalar(1.05);
    stand.add(b.root);
    b.play("wave", false);
  }).catch(() => o.onBarfi?.(false));

  let lastHour = -1;
  const applySky = () => {
    const h = kabulHour(o.now());
    if (Math.abs(h - lastHour) < 1 / 60) return;
    lastHour = h;
    const s = skyAt(h);
    sky.set(s.top, s.horizon, s.stars);
    fogColor.setRGB(s.horizon[0], s.horizon[1], s.horizon[2]);
    hemi.color.setRGB(s.top[0] * 0.6 + 0.4, s.top[1] * 0.6 + 0.4, s.top[2] * 0.6 + 0.4);
    hemi.intensity = s.ambient * 1.6;
    key.color.setRGB(s.light[0], s.light[1], s.light[2]);
    key.intensity = s.lightPower * 1.5;
    // the sun (or the moon at night) crosses the sky behind the peaks
    const day = s.sun > -0.15;
    const arc = day ? Math.max(-0.15, s.sun) : Math.max(0.35, -s.sun);
    // by day the sun goes east to west from 07:00 to 16:50; at night the moon from 17:00 to 07:00
    const along = day ? (h - 7) / 9.85 : (((h - 17) % 24) + 24) % 24 / 14;
    sunDisc.position.set(-12 + Math.min(1, Math.max(0, along)) * 24, -1.5 + arc * 9, -23);
    sunDisc.material.uniforms.uColor.value.set(day ? (s.phase === "day" ? 0xfff4d6 : 0xffb070) : 0xe8eeff);
    sunDisc.material.uniforms.uAlpha.value = day ? 0.95 : 0.7;
    sunDisc.material.uniforms.uCore.value = day ? 0.2 : 0.16;
    sunDisc.scale.setScalar(day ? 1 : 0.6);
    key.position.set(sunDisc.position.x * 0.3, 6, 4);
  };
  applySky();

  const fit = (aspect: number) => {
    // a wide, short strip: keep Barfi and the near snow in frame at any width
    camera.fov = aspect > 2.6 ? 26 : 32;
    camera.position.set(0, 0.95, 6.4 - Math.min(1.2, (aspect - 1.6) * 0.6));
    camera.lookAt(0, aim.y, 0);
    camera.updateProjectionMatrix();
  };
  fit(2);

  return {
    scene, camera, animated: !o.calm, priority: 1,
    tick(dt, t) {
      applySky();
      const px = o.dpr;
      sky.tick(t, px);
      snow.tick(o.calm ? 0 : t, px);
      barfi?.update(dt);
    },
    resize(w, h) { fit(w / h); },
    react(mood) { if (barfi) barfi.play(mood, false); },
    setStreak(streak) {
      const look = snowFor(streak, o.lowEnd);
      if (look.flakes === flakes) return;
      flakes = look.flakes;
      scene.remove(snow.points);
      snowBin?.dispose();
      snowBin = new Bin();
      snow = snowfall(snowBin, rng(11), look.flakes, { w: 10, h: 5, d: 6 }, look);
      snow.points.position.set(0, 0, -1);
      scene.add(snow.points);
    },
    dispose() {
      gone = true;
      barfi?.dispose();
      snowBin?.dispose();
      bin.dispose();
    },
  };
}
