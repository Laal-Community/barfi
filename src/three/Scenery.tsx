// React side of the scenery scenes drawn by the shared renderer (hub.ts): the streak lantern and the profile shelf.
// three.js and each scene's code load only when the scene mounts (lazy chunks).
// Without WebGL a scene shows its drawn stand-in (a flat lantern, a plank) and never a character moved by CSS;
// with reduced motion it draws one still 3D frame.
import { useEffect, useRef, useState } from "react";
import type { WebGLRenderer } from "three";
import { reducedMotion } from "../lib/fx";
import { capDpr } from "./levels";
import { hasWebGL, isIOS, isLowEnd } from "./support";
import { lanternLook } from "./sky";
import type { HubView, ViewSpec } from "./hub";
import type { LanternHandle } from "./lanternScene";
import "./three.css";

type Phase = "wait" | "live" | "off";

/** Mounts a hub scene in the returned ref's element; `make` builds it (it may import its scene module lazily). */
export function useHubScene<T extends ViewSpec>(make: (r: WebGLRenderer, env: { lowEnd: boolean; calm: boolean; dpr: number }) => Promise<T> | T, deps: readonly unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("wait");
  const spec = useRef<T | null>(null);
  const viewRef = useRef<HubView | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!hasWebGL()) { setPhase("off"); return; }
    let gone = false, view: HubView | null = null;
    const lowEnd = isLowEnd() || isIOS(), calm = reducedMotion();
    const dpr = capDpr(window.devicePixelRatio, lowEnd);
    void import("./hub").then(({ createView }) => createView(el, async (r) => {
      const s = await make(r, { lowEnd, calm, dpr });
      spec.current = s;
      return s;
    }, { dpr, lowEnd, onLost: () => { if (!gone) setPhase("off"); } })).then((v) => {
      if (gone) { v?.dispose(); return; }
      if (!v) { setPhase("off"); return; }
      view = v;
      viewRef.current = v;
      setPhase("live");
    }).catch(() => { if (!gone) setPhase("off"); });
    return () => { gone = true; view?.dispose(); viewRef.current = null; spec.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  /** Draw a fresh frame (a still scene whose look changed). */
  const invalidate = () => viewRef.current?.invalidate();
  return { ref, phase, spec, invalidate };
}

/**
 * The streak lantern (3D): glows brighter with the streak, dark at 0. Without WebGL, a drawn lantern standing still
 * (scenery, not a character). Sized by its box.
 */
export function StreakLantern({ streak, learnedToday, className = "" }: { streak: number; learnedToday: boolean; className?: string }) {
  const { ref, phase, spec, invalidate } = useHubScene<LanternHandle>(async (r, env) => {
    const { createLantern } = await import("./lanternScene");
    return createLantern(r, { streak, learnedToday, ...env });
  }, []);
  useEffect(() => { spec.current?.setLook(streak, learnedToday); invalidate(); }, [streak, learnedToday, spec]); // eslint-disable-line react-hooks/exhaustive-deps
  const look = lanternLook(streak, learnedToday);
  return (
    <span className={`lantern is-${phase} ${look.lit ? "lit" : "dark"} ${className}`} ref={ref} aria-hidden="true" style={{ "--glow": look.glow } as React.CSSProperties}>
      {phase !== "live" && <LanternGlyph lit={look.lit} />}
    </span>
  );
}

/** The lantern as a small flat glyph: the top bar's streak icon, and the no-WebGL stand-in. */
export function LanternGlyph({ lit, size }: { lit: boolean; size?: number }) {
  return (
    <svg className={`lantern-glyph ${lit ? "lit" : ""}`} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path className="lg-handle" d="M9 4.2a3 3 0 016 0" fill="none" strokeWidth="1.6" strokeLinecap="round" />
      <path className="lg-cap" d="M7 7.2L12 4.6l5 2.6z" />
      <rect className="lg-glass" x="7.6" y="7.6" width="8.8" height="10.4" rx="1.4" />
      <path className="lg-flame" d="M12 9.4s2.2 2 2.2 4.2a2.2 2.2 0 01-4.4 0c0-1 .6-1.8.6-1.8s.3.9.9.9c0-1.8.7-3.3.7-3.3z" />
      <rect className="lg-base" x="6.4" y="18" width="11.2" height="2.4" rx="1" />
    </svg>
  );
}

export interface ShelfZone { key: string; label: string; value: string; onOpen(): void }
/**
 * The profile's trophy shelf: certificates, badges and outfits as 3D objects on a wooden shelf. Each of the three
 * zones is a real button over its part of the shelf (the same taps as the cards it replaces). Without WebGL the
 * buttons and their counts stay, over a drawn plank.
 */
export function TrophyShelf({ label, certificates, badges, outfits, zones }: { label: string; certificates: number; badges: { earned: number; total: number }; outfits: readonly string[]; zones: readonly [ShelfZone, ShelfZone, ShelfZone] }) {
  const key = `${certificates}|${badges.earned}/${badges.total}|${outfits.join(",")}`;
  const { ref, phase } = useHubScene<ViewSpec>(async (r, env) => {
    const { createShelf } = await import("./shelfScene");
    const rtl = typeof document !== "undefined" && getComputedStyle(document.documentElement).direction === "rtl";
    return createShelf(r, { certificates, badges, outfits, rtl }, env);
  }, [key]);
  return (
    <section className={`trophy-shelf is-${phase}`} aria-label={label}>
      <div className="ts-stage" ref={ref} aria-hidden="true" />
      <div className="ts-zones">
        {zones.map((z) => (
          <button key={z.key} type="button" className={`ts-zone ts-${z.key}`} onClick={z.onOpen}>
            <strong>{z.label}</strong><small>{z.value}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
