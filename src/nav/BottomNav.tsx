import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  BUB, R, MORPH_MS, FADE_MS, clamp, easeInOutCubic, morphAt, fadeAt, restFrame, barPath, capPath, bridgePath,
  topY, capThick, capHalf, wellPath, RN, type Frame, type Gap,
} from "./morph";
import { SnowFall } from "./snow";
import { drawSnow } from "./snowDraw";

/**
 * The phone tab bar: a white, rounded, floating bar. The selected tab is a raised Barfi-blue circle sitting in a curved
 * notch. Changing tabs is a liquid morph (src/nav/morph.ts): the bar and its notch are one SVG path redrawn each frame
 * (requestAnimationFrame, only while something moves), the circle is a metaball that squashes, stretches and pops into
 * the new notch, and its icon cross-fades. In winter the bar wears a snow cap that opens over the notch; when it opens,
 * the snow there breaks off and falls into the notch (src/nav/snow.ts, drawn on a small canvas clipped to the notch),
 * while the cap re-forms over the tab that was left. Positions are measured from the buttons (physical px from the
 * bar's left edge), so RTL (Dari, Pashto) and LTR line up the same way. Reduced motion: a quick fade, no snow.
 * Nothing here takes taps: the buttons underneath do.
 */
export function BottomNav({ tab, tabs, bubbles, label, winter, children }: {
  tab: string; tabs: readonly string[]; bubbles: Record<string, ReactNode>; label: string; winter: boolean; children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const ctl = useRef<Ctl | null>(null);
  const [ready, setReady] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const winterRef = useRef(winter);
  winterRef.current = winter;

  useLayoutEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const c = new Ctl(nav, () => winterRef.current);
    ctl.current = c;
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => c.layout()) : null;
    ro?.observe(nav);
    return () => { ro?.disconnect(); c.stop(); ctl.current = null; };
  }, []);
  useLayoutEffect(() => {
    const c = ctl.current;
    if (!c) return;
    if (c.select(tabs.indexOf(tab))) setReady(true);
  }, [tab, tabs]);
  useLayoutEffect(() => { ctl.current?.render(); }, [winter]);

  return (
    <nav ref={ref} className={`bottomnav ${ready ? "bn-ready" : ""}`} aria-label={label}>
      <svg className="bn-svg" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id={`bnw${uid}`} className="bn-wellg" gradientUnits="userSpaceOnUse" r={RN}>
            <stop offset=".72" className="bn-w0" /><stop offset=".93" className="bn-w1" /><stop offset="1" className="bn-w2" />
          </radialGradient>
        </defs>
        <path className="bn-well" fill={`url(#bnw${uid})`} />
        <path className="bn-bar" />
        <path className="bn-cap-e" transform="translate(0 -0.7)" />
        <path className="bn-cap-u" transform="translate(0 2.2)" />
        <path className="bn-cap" />
      </svg>
      <canvas className="bn-snow" aria-hidden="true" />
      <span className="bn-shadow" aria-hidden="true" />
      <svg className="bn-blob" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`bng${uid}`} gradientUnits="userSpaceOnUse">
            <stop offset="0" className="bn-s1" /><stop offset=".55" className="bn-s2" /><stop offset="1" className="bn-s3" />
          </linearGradient>
          <radialGradient id={`bnh${uid}`} cx=".5" cy="0" r=".75">
            <stop offset="0" stopColor="#fff" stopOpacity=".38" /><stop offset=".6" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className="bn-goo" fill={`url(#bng${uid})`}>
          <path className="bn-bridge" /><circle className="bn-tail" r="0" /><circle className="bn-lead" r={R} />
          <circle className="bn-gloss" r={R - 0.5} fill={`url(#bnh${uid})`} />
        </g>
      </svg>
      <span className="bn-ics" aria-hidden="true">
        {tabs.map((id) => <span key={id} className="bn-ic" data-tab={id}>{bubbles[id]}</span>)}
      </span>
      {children}
    </nav>
  );
}

const SNOW_TOP = 44; // the snow canvas reaches this far above the bar

/** Drives one bar: measures the tabs, runs the morph and the snow, writes attributes. No React state per frame. */
class Ctl {
  private W = 0; private H = 0; private xs: number[] = [];
  private idx = -1; private prevIdx = -1;
  private from = 0; private to = 0; private t0 = 0; private mode: "morph" | "fade" | null = null;
  private gaps: { x: number; idx: number; o0: number; o1: number; start: number; dur: number; o: number; snow: SnowFall | null; h: number }[] = [];
  private raf = 0; private last = 0; private seed = 1; private f: Frame = restFrame(0); private k = 1;
  private bar: SVGPathElement; private cap: SVGPathElement; private capU: SVGPathElement; private capE: SVGPathElement;
  private well: SVGPathElement; private wellG: SVGRadialGradientElement;
  private goo: SVGGElement; private bridge: SVGPathElement; private tail: SVGCircleElement; private lead: SVGCircleElement;
  private gloss: SVGCircleElement; private grad: SVGLinearGradientElement; private shadow: HTMLElement; private ics: HTMLElement;
  private canvas: HTMLCanvasElement; private g: CanvasRenderingContext2D | null = null; private dirty = false;

  constructor(private nav: HTMLElement, private winter: () => boolean) {
    const q = <T extends Element>(s: string) => nav.querySelector(s) as T;
    this.bar = q(".bn-bar"); this.cap = q(".bn-cap"); this.capU = q(".bn-cap-u"); this.capE = q(".bn-cap-e");
    this.well = q(".bn-well"); this.wellG = q(".bn-wellg");
    this.goo = q(".bn-goo"); this.bridge = q(".bn-bridge"); this.tail = q(".bn-tail"); this.lead = q(".bn-lead");
    this.gloss = q(".bn-gloss"); this.grad = q(".bn-blob linearGradient"); this.shadow = q(".bn-shadow"); this.ics = q(".bn-ics");
    this.canvas = q(".bn-snow");
  }

  private now() { return performance.now(); }
  private reduced() { return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches; }

  /** Measure the bar and its buttons. Returns false while the bar has no size (hidden on wide screens). */
  private measure(): boolean {
    const W = this.nav.clientWidth, H = this.nav.clientHeight;
    if (!W || !H) return false;
    const btns = Array.from(this.nav.querySelectorAll<HTMLElement>(":scope > .nav-btn"));
    this.xs = btns.map((b) => b.offsetLeft + b.offsetWidth / 2);
    if (W !== this.W || H !== this.H) {
      this.W = W; this.H = H;
      this.k = Math.min(3, window.devicePixelRatio || 1);
      this.canvas.width = Math.round(W * this.k); this.canvas.height = Math.round((H + SNOW_TOP) * this.k);
      this.g = null;
    }
    return true;
  }

  layout() {
    if (!this.measure() || this.idx < 0) return;
    if (!this.mode) {
      const x = this.xs[this.idx];
      this.f = restFrame(x); this.from = this.to = x;
      this.gaps = [{ x, idx: this.idx, o0: 1, o1: 1, start: 0, dur: 1, o: 1, snow: null, h: capHalf(1) }];
    } else this.to = this.xs[this.idx];
    this.render();
  }

  /** Select tab i. The first call (or a call while hidden) places everything without animating. */
  select(i: number): boolean {
    if (i < 0 || !this.measure()) return false;
    if (i === this.idx && this.mode === null) { this.render(); return true; }
    const now = this.now();
    if (this.idx < 0) {
      this.idx = i; this.layout(); return true;
    }
    if (i === this.idx) return true;
    const reduce = this.reduced();
    const cur = this.frameAt(now);
    this.prevIdx = this.idx; this.idx = i;
    this.from = cur.lx; this.to = this.xs[i]; this.t0 = now; this.mode = reduce ? "fade" : "morph";
    const D = reduce ? FADE_MS : MORPH_MS;
    for (const gp of this.gaps) {
      gp.o0 = gp.o; gp.o1 = 0;
      gp.start = reduce ? now + D / 2 : now + D * 0.2; gp.dur = reduce ? 1 : D * 0.75;
      if (gp.snow) gp.snow.fading = true;
    }
    this.gaps.push({
      x: this.to, idx: i, o0: 0, o1: 1, o: 0, h: 0,
      start: reduce ? now + D / 2 : now + D * 0.54, dur: reduce ? 1 : D * 0.3,
      snow: !reduce && this.winter() ? new SnowFall(this.to, this.seed++) : null,
    });
    this.kick();
    return true;
  }

  private frameAt(now: number): Frame {
    if (!this.mode) return this.f;
    const u = (now - this.t0) / (this.mode === "fade" ? FADE_MS : MORPH_MS);
    return this.mode === "fade" ? fadeAt(this.from, this.to, u) : morphAt(this.from, this.to, u);
  }

  private kick() {
    if (this.raf) return;
    this.last = this.now();
    this.raf = requestAnimationFrame(this.tick);
  }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; }

  private tick = (now: number) => {
    this.raf = 0;
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    this.f = this.frameAt(now);
    const u = this.mode ? (now - this.t0) / (this.mode === "fade" ? FADE_MS : MORPH_MS) : 1;
    let moving = u < 1;
    if (!moving && this.mode) { this.mode = null; this.f = restFrame(this.to); }
    const f = this.f, W = this.W;
    for (const gp of this.gaps) {
      gp.o = gp.o0 + (gp.o1 - gp.o0) * easeInOutCubic(clamp((now - gp.start) / gp.dur));
      if (gp.o !== gp.o1) moving = true;
      const h = capHalf(gp.o);
      if (gp.snow && !gp.snow.fading && h > gp.h && this.winter())
        gp.snow.breakOff(gp.h, h, (x) => topY(x, W, f) - capThick(x), (x) => topY(x, W, f) + 0.5);
      gp.h = h;
      if (gp.snow) {
        const own = gp.idx === this.idx;
        gp.snow.step(dt, own ? f.lx : gp.snow.cx, own ? f.ly : gp.snow.cy);
        if (gp.snow.active) moving = true;
      }
    }
    this.gaps = this.gaps.filter((gp) => gp.o1 > 0 || gp.o > 0 || gp.snow?.active);
    this.render();
    if (moving) this.raf = requestAnimationFrame(this.tick);
  };

  render() {
    if (!this.W) return;
    const f = this.f, W = this.W, H = this.H;
    this.bar.setAttribute("d", barPath(W, H, f));
    this.well.setAttribute("d", wellPath(W, f));
    this.wellG.setAttribute("cx", String(f.lx)); this.wellG.setAttribute("cy", String(f.ly));
    const caps = [this.cap, this.capU, this.capE];
    if (this.winter()) {
      const d = capPath(W, f, this.gaps.map((g): Gap => ({ x: g.x, o: g.o })));
      for (const c of caps) c.setAttribute("d", d);
    } else if (this.cap.hasAttribute("d")) for (const c of caps) c.removeAttribute("d");
    // the circle and the blob it leaves behind
    const { lx, ly, sx, sy } = f;
    this.goo.setAttribute("transform", `translate(${lx} ${ly}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${-lx} ${-ly})`);
    this.goo.style.opacity = f.alpha < 1 ? String(f.alpha) : "";
    this.lead.setAttribute("cx", String(lx)); this.lead.setAttribute("cy", String(ly));
    this.gloss.setAttribute("cx", String(lx)); this.gloss.setAttribute("cy", String(ly));
    // the blob left behind shows only while the liquid bridge still holds it (no stray droplet once it snaps)
    const br = f.tr > 0.5 ? bridgePath([lx, ly], R, [f.tx, f.ty], f.tr) : "";
    const held = br !== "" || Math.abs(lx - f.tx) < R;
    this.tail.setAttribute("cx", String(f.tx)); this.tail.setAttribute("cy", String(f.ty)); this.tail.setAttribute("r", String(held ? Math.max(0, f.tr) : 0));
    this.bridge.setAttribute("d", br);
    this.grad.setAttribute("x1", String(lx - R * 0.55)); this.grad.setAttribute("y1", String(ly - R));
    this.grad.setAttribute("x2", String(lx + R * 0.55)); this.grad.setAttribute("y2", String(ly + R));
    this.shadow.style.transform = `translate(${lx - BUB / 2}px, ${ly - R}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    this.shadow.style.opacity = f.alpha < 1 ? String(f.alpha) : "";
    this.ics.style.transform = `translate(${lx}px, ${ly}px)`;
    this.ics.querySelectorAll<HTMLElement>(":scope > .bn-ic").forEach((el, i) => {
      const st = i === this.idx ? f.newIcon : i === this.prevIdx && this.mode ? f.oldIcon : null;
      const o = st ? st.o * f.alpha : 0;
      el.style.opacity = String(o);
      el.style.transform = st && st.s !== 1 ? `scale(${st.s.toFixed(4)})` : "";
    });
    // snow
    const any = this.gaps.some((g) => g.snow?.active);
    if (any || this.dirty) {
      if (!this.g) this.g = this.canvas.getContext("2d");
      const g = this.g;
      if (g) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, this.canvas.width, this.canvas.height);
        for (const gp of this.gaps) {
          if (!gp.snow?.active) continue;
          const own = gp.idx === this.idx;
          drawSnow(g, gp.snow, own ? lx : gp.snow.cx, own ? ly : gp.snow.cy, -16, this.k, SNOW_TOP);
        }
      }
      this.dirty = any;
    }
  }
}
