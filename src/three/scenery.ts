// Procedural scenery pieces for the scenery scenes (no image files: everything is made in code, so the APK carries
// a few kilobytes of JavaScript instead of models): low-poly snowy mountains, pines, a snow field, falling snow, a
// gradient sky with stars. Loaded lazily with three.js.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial,
  NormalBlending, PlaneGeometry, Points, ShaderMaterial, type Material,
} from "three";
import type { Rgb } from "./sky";

/** A small seeded random generator, so the same scene comes out the same on every open. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** Everything a scene made here owns, to free in one go. */
export class Bin {
  private items: { dispose(): void }[] = [];
  add<T extends { dispose(): void }>(x: T): T { this.items.push(x); return x; }
  dispose() { for (const x of this.items) x.dispose(); this.items = []; }
}

/**
 * A low-poly mountain: a jagged cone, rock below the snow line and snow above it (vertex colours, flat shading).
 * Its base sits on y = 0.
 */
export function mountain(bin: Bin, r: () => number, opts: { radius: number; height: number; snowLine: number; rock: number; snow?: number; sides?: number }): Mesh {
  const sides = opts.sides ?? 7;
  const g = bin.add(new ConeGeometry(opts.radius, opts.height, sides, 4, false));
  const pos = g.attributes.position as BufferAttribute;
  const rock = new Color(opts.rock), snow = new Color(opts.snow ?? 0xf4f8ff), shade = new Color(opts.rock).multiplyScalar(0.78);
  const colors = new Float32Array(pos.count * 3);
  const half = opts.height / 2;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const top = y > half - 1e-4;
    if (!top) {
      // jagged ridges: push each ring vertex in and out, more near the bottom
      const k = 1 + (r() - 0.5) * 0.34 * (1 - (y + half) / opts.height * 0.5);
      pos.setX(i, pos.getX(i) * k);
      pos.setZ(i, pos.getZ(i) * k);
      if (y > -half + 1e-4) pos.setY(i, y + (r() - 0.5) * opts.height * 0.06);
    }
    const h = (pos.getY(i) + half) / opts.height;
    const c = h > opts.snowLine + (r() - 0.5) * 0.08 ? snow : r() < 0.5 ? rock : shade;
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.translate(0, half, 0);
  const m = new Mesh(g, bin.add(new MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  return m;
}

/** A snowy pine: three stacked cones on a trunk, about 1 unit tall. */
export function pine(bin: Bin, tone = 0x2f5d4a): Group {
  const grp = new Group();
  const leaf = bin.add(new MeshLambertMaterial({ color: tone, flatShading: true }));
  const snow = bin.add(new MeshLambertMaterial({ color: 0xf2f6fc, flatShading: true }));
  const trunk = new Mesh(bin.add(new CylinderGeometry(0.05, 0.07, 0.22, 5)), bin.add(new MeshLambertMaterial({ color: 0x5b4030 })));
  trunk.position.y = 0.11;
  grp.add(trunk);
  [[0.38, 0.42, 0.32], [0.3, 0.36, 0.56], [0.2, 0.3, 0.78]].forEach(([rad, h, y], i) => {
    const c = new Mesh(bin.add(new ConeGeometry(rad, h, 6)), leaf);
    c.position.y = y;
    grp.add(c);
    const cap = new Mesh(bin.add(new ConeGeometry(rad * 0.55, h * 0.35, 6)), snow);
    cap.position.y = y + h * 0.33 + (i === 2 ? 0.02 : 0);
    grp.add(cap);
  });
  return grp;
}

/** A gently rolling snow field (y = 0 on average), `w` wide and `d` deep. */
export function snowField(bin: Bin, r: () => number, w: number, d: number, tint = 0xf3f7fd): Mesh {
  const g = bin.add(new PlaneGeometry(w, d, 18, 8));
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, (r() - 0.5) * 0.08 + Math.sin(pos.getX(i) * 1.3) * 0.03);
  g.computeVertexNormals();
  return new Mesh(g, bin.add(new MeshLambertMaterial({ color: tint, flatShading: true })));
}

/** A sky backdrop: a big plane with a vertical gradient and stars that fade in at night. Colours set with setSky(). */
export function skyBackdrop(bin: Bin, r: () => number, w: number, h: number) {
  const g = bin.add(new PlaneGeometry(w, h));
  const mat = bin.add(new ShaderMaterial({
    uniforms: { uTop: { value: new Color() }, uHorizon: { value: new Color() } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 uTop; uniform vec3 uHorizon; varying vec2 vUv; void main(){ float t = smoothstep(0.0, 1.0, vUv.y); gl_FragColor = vec4(mix(uHorizon, uTop, t), 1.0); }",
    depthWrite: false,
  }));
  const sky = new Mesh(g, mat);
  // stars: points scattered over the upper part of the backdrop, twinkling on the GPU
  const n = 140;
  const pts = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { pts.set([(r() - 0.5) * w, h * (0.05 + r() * 0.45), 0.01], i * 3); seed[i] = r(); }
  const sg = bin.add(new BufferGeometry());
  sg.setAttribute("position", new BufferAttribute(pts, 3));
  sg.setAttribute("seed", new BufferAttribute(seed, 1));
  const smat = bin.add(new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uPx: { value: 1 } },
    vertexShader: "attribute float seed; varying float vSeed; uniform float uPx; void main(){ vSeed = seed; gl_PointSize = (1.2 + seed * 1.9) * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uTime; uniform float uAlpha; varying float vSeed; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(d)); float tw = 0.65 + 0.35 * sin(uTime * (1.0 + vSeed * 2.5) + vSeed * 40.0); gl_FragColor = vec4(1.0, 0.97, 0.88, a * uAlpha * tw); }",
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  const stars = new Points(sg, smat);
  const grp = new Group();
  grp.add(sky, stars);
  return {
    group: grp,
    set(top: Rgb, horizon: Rgb, starAlpha: number) {
      (mat.uniforms.uTop.value as Color).setRGB(top[0], top[1], top[2]);
      (mat.uniforms.uHorizon.value as Color).setRGB(horizon[0], horizon[1], horizon[2]);
      smat.uniforms.uAlpha.value = starAlpha;
    },
    tick(t: number, px: number) { smat.uniforms.uTime.value = t; smat.uniforms.uPx.value = px; },
  };
}

/**
 * Falling snow inside a box (w × h × d, centred on x/z, from y = 0 up), moved entirely on the GPU from one time
 * uniform: every flake falls, drifts sideways and wraps back to the top.
 */
export function snowfall(bin: Bin, r: () => number, count: number, box: { w: number; h: number; d: number }, opts: { speed: number; size: number; color?: number }) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos.set([(r() - 0.5) * box.w, r() * box.h, (r() - 0.5) * box.d], i * 3); seed[i] = r(); }
  const g = bin.add(new BufferGeometry());
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("seed", new BufferAttribute(seed, 1));
  const mat = bin.add(new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uH: { value: box.h }, uSpeed: { value: opts.speed }, uSize: { value: opts.size }, uPx: { value: 1 }, uColor: { value: new Color(opts.color ?? 0xffffff) } },
    vertexShader: `attribute float seed; uniform float uTime, uH, uSpeed, uSize, uPx; varying float vA;
      void main(){ vec3 p = position; float fall = uTime * uSpeed * (0.6 + seed * 0.8);
        p.y = mod(p.y - fall, uH); p.x += sin(uTime * (0.6 + seed) + seed * 30.0) * 0.12; p.z += cos(uTime * 0.5 + seed * 12.0) * 0.06;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPx * (1.6 + seed * 2.2) * (6.0 / max(1.0, -mv.z));
        vA = smoothstep(0.0, 0.25, p.y) * smoothstep(uH, uH * 0.8, p.y); }`,
    fragmentShader: "uniform vec3 uColor; varying float vA; void main(){ float a = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(uColor, a * vA * 0.9); }",
    transparent: true, depthWrite: false, blending: NormalBlending,
  }));
  const pts = new Points(g, mat);
  pts.frustumCulled = false;
  return { points: pts, tick(t: number, px: number) { mat.uniforms.uTime.value = t; mat.uniforms.uPx.value = px; } };
}

/** A soft round glow (sun, moon, lantern halo): a camera-facing disc with a radial falloff, additive. */
export function glowDisc(bin: Bin, color: number, size: number): Mesh & { material: ShaderMaterial } {
  const mat = bin.add(new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uAlpha: { value: 1 }, uCore: { value: 0.18 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 uColor; uniform float uAlpha, uCore; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); a = a * a + smoothstep(uCore + 0.04, uCore, d); gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0) * uAlpha); }",
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  return new Mesh(bin.add(new PlaneGeometry(size, size)), mat) as Mesh & { material: ShaderMaterial };
}

export const disposeMaterial = (m: Material | Material[]) => (Array.isArray(m) ? m.forEach((x) => x.dispose()) : m.dispose());
