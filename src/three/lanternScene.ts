// The streak lantern: a small brass-and-glass lantern made in code, its flame (a GPU flicker) and the light it throws
// grow with the streak (sky.ts lanternLook): dark with no streak, a small warm glow on day one, radiant by a year.
// A few flakes drift past it. Drawn by the shared renderer (hub.ts).
import {
  AdditiveBlending, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshLambertMaterial,
  PerspectiveCamera, PointLight, Scene, ShaderMaterial, SphereGeometry, TorusGeometry, BoxGeometry, type WebGLRenderer,
} from "three";
import type { ViewSpec } from "./hub";
import { Bin, glowDisc, rng, snowfall } from "./scenery";
import { lanternLook, type LanternLook } from "./sky";

export interface LanternHandle extends ViewSpec { setLook(streak: number, learnedToday: boolean): void }

export function createLantern(_r: WebGLRenderer, o: { streak: number; learnedToday: boolean; calm: boolean; lowEnd: boolean; dpr: number }): LanternHandle {
  const bin = new Bin();
  const scene = new Scene();
  scene.add(new HemisphereLight(0xdde8ff, 0x405070, 1.1));
  const key = new DirectionalLight(0xffffff, 0.9);
  key.position.set(-2, 3, 4);
  scene.add(key);

  const lantern = new Group();
  scene.add(lantern);
  const brass = bin.add(new MeshLambertMaterial({ color: 0xb4823a, emissive: 0x000000 }));
  const dark = bin.add(new MeshLambertMaterial({ color: 0x3a3f4c }));
  // base, posts, cap, ring and handle
  const base = new Mesh(bin.add(new CylinderGeometry(0.46, 0.52, 0.14, 8)), dark); base.position.y = 0.07; lantern.add(base);
  const plate = new Mesh(bin.add(new CylinderGeometry(0.42, 0.42, 0.05, 8)), brass); plate.position.y = 0.16; lantern.add(plate);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const post = new Mesh(bin.add(new BoxGeometry(0.05, 0.9, 0.05)), brass);
    post.position.set(Math.cos(a) * 0.36, 0.62, Math.sin(a) * 0.36);
    lantern.add(post);
  }
  const top = new Mesh(bin.add(new CylinderGeometry(0.44, 0.44, 0.06, 8)), brass); top.position.y = 1.08; lantern.add(top);
  const cap = new Mesh(bin.add(new ConeGeometry(0.46, 0.34, 8)), dark); cap.position.y = 1.28; lantern.add(cap);
  const knob = new Mesh(bin.add(new SphereGeometry(0.06, 10, 8)), brass); knob.position.y = 1.47; lantern.add(knob);
  const handle = new Mesh(bin.add(new TorusGeometry(0.2, 0.025, 6, 20, Math.PI)), brass); handle.position.y = 1.5; lantern.add(handle);
  // glass: a warm, faintly glowing box the flame shows through
  const glassMat = bin.add(new MeshLambertMaterial({ color: 0xfff3dc, transparent: true, opacity: 0.22, emissive: new Color(0xffb347), emissiveIntensity: 0, depthWrite: false }));
  const glass = new Mesh(bin.add(new CylinderGeometry(0.34, 0.34, 0.86, 8, 1, true)), glassMat); glass.position.y = 0.62; lantern.add(glass);
  // the flame: a teardrop whose shape and heat flicker on the GPU
  const flameMat = bin.add(new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGlow: { value: 0 }, uRate: { value: 6 } },
    vertexShader: `uniform float uTime, uRate; varying vec3 vP;
      void main(){ vP = position; vec3 p = position; float h = clamp(p.y * 2.0 + 0.5, 0.0, 1.0);
        p.xz *= 1.0 - h * h * 0.75;
        p.x += sin(uTime * uRate + p.y * 6.0) * 0.06 * h; p.z += cos(uTime * uRate * 0.8 + p.y * 5.0) * 0.04 * h;
        p *= 0.92 + 0.08 * sin(uTime * uRate * 1.7);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uGlow; varying vec3 vP;
      void main(){ float h = clamp(vP.y + 0.5, 0.0, 1.0); vec3 c = mix(vec3(1.0, 0.95, 0.7), vec3(1.0, 0.45, 0.08), h);
        gl_FragColor = vec4(c, (1.0 - h * 0.6) * uGlow); }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  const flameGeo = bin.add(new SphereGeometry(0.5, 16, 12));
  flameGeo.scale(0.22, 0.5, 0.22);
  flameGeo.translate(0, 0.05, 0);
  const flame = new Mesh(flameGeo, flameMat);
  flame.position.y = 0.45;
  lantern.add(flame);
  const wick = new Mesh(bin.add(new CylinderGeometry(0.06, 0.08, 0.14, 8)), dark); wick.position.y = 0.25; lantern.add(wick);
  const light = new PointLight(0xffa64a, 0, 3.2, 1.6);
  light.position.y = 0.6;
  lantern.add(light);
  // the halo: a soft disc behind the lantern
  const halo = glowDisc(bin, 0xffb85c, 1.5);
  halo.position.set(0, 0.62, -0.5);
  scene.add(halo);

  const snow = snowfall(bin, rng(5), o.lowEnd ? 18 : 30, { w: 3, h: 2.4, d: 1.2 }, { speed: 0.25, size: 0.7 });
  snow.points.position.set(0, -0.1, 0.2);
  scene.add(snow.points);

  const camera = new PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0.95, 4.1);
  camera.lookAt(0, 0.78, 0);

  let look: LanternLook = lanternLook(o.streak, o.learnedToday);
  const apply = () => {
    flameMat.uniforms.uGlow.value = look.lit ? 0.55 + look.glow * 0.45 : 0;
    flameMat.uniforms.uRate.value = look.flicker || 4;
    flame.scale.setScalar(look.lit ? 0.7 + look.glow * 0.5 : 0.001);
    glassMat.emissiveIntensity = look.lit ? 0.15 + look.glow * 0.9 : 0;
    glassMat.opacity = look.lit ? 0.22 + look.glow * 0.2 : 0.18;
    light.intensity = look.lit ? 1 + look.glow * 5 : 0;
    halo.material.uniforms.uAlpha.value = look.lit ? 0.18 + look.glow * 0.5 : 0;
    halo.scale.setScalar(Math.min(1.45, 0.75 + (look.halo || 0) * 0.22));
    brass.emissive.setRGB(look.glow * 0.22, look.glow * 0.12, 0);
  };
  apply();

  return {
    scene, camera, animated: !o.calm, priority: 1,
    tick(_dt, t) {
      const f = look.lit ? 0.92 + 0.08 * Math.sin(t * look.flicker) * Math.sin(t * look.flicker * 0.37 + 1) : 1;
      flameMat.uniforms.uTime.value = t;
      light.intensity = look.lit ? (1 + look.glow * 5) * f : 0;
      lantern.rotation.z = Math.sin(t * 0.9) * 0.025;
      lantern.rotation.y = 0.35 + Math.sin(t * 0.4) * 0.08;
      snow.tick(t, o.dpr);
    },
    resize(w, h) {
      const aspect = w / h;
      camera.position.z = aspect < 0.9 ? 4.1 / Math.max(0.55, aspect) * 0.9 : 4.1;
      camera.updateProjectionMatrix();
    },
    setLook(streak, learnedToday) { look = lanternLook(streak, learnedToday); apply(); },
    dispose() { bin.dispose(); },
  };
}
