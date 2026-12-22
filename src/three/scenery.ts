// Procedural pieces for the scenery scenes (no image files: everything is made in code, so the APK carries a few
// kilobytes of JavaScript instead of models): falling snow and a soft glow. Loaded lazily with three.js.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Mesh, NormalBlending, PlaneGeometry, Points, ShaderMaterial } from "three";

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

/** A soft round glow (the lantern halo): a camera-facing disc with a radial falloff, additive. */
export function glowDisc(bin: Bin, color: number, size: number): Mesh & { material: ShaderMaterial } {
  const mat = bin.add(new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uAlpha: { value: 1 }, uCore: { value: 0.18 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 uColor; uniform float uAlpha, uCore; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); a = a * a + smoothstep(uCore + 0.04, uCore, d); gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0) * uAlpha); }",
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  return new Mesh(bin.add(new PlaneGeometry(size, size)), mat) as Mesh & { material: ShaderMaterial };
}
