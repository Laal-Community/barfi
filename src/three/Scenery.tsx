// React side of the scenery scenes drawn by the shared renderer (hub.ts): the profile trophy shelf.
// three.js and each scene's code load only when the scene mounts (lazy chunks).
// Without WebGL a scene shows its drawn stand-in (a plank) and never a character moved by CSS;
// with reduced motion it draws one still 3D frame.
import { useEffect, useRef, useState } from "react";
import type { WebGLRenderer } from "three";
import { reducedMotion } from "../lib/fx";
import { capDpr } from "./levels";
import { hasWebGL, isIOS, isLowEnd } from "./support";
import { weakNet } from "../lib/weaknet";
import type { HubView, ViewSpec } from "./hub";
import "./three.css";

type Phase = "wait" | "live" | "off";

/** Mounts a hub scene in the returned ref's element; `make` builds it (it may import its scene module lazily). */
export function useHubScene<T extends ViewSpec>(make: (r: WebGLRenderer, env: { lowEnd: boolean; calm: boolean; dpr: number }) => Promise<T> | T, deps: readonly unknown[], enabled = true) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("wait");
  const spec = useRef<T | null>(null);
  const viewRef = useRef<HubView | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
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
  }, [...deps, enabled]);
  /** Draw a fresh frame (a still scene whose look changed). */
  const invalidate = () => viewRef.current?.invalidate();
  return { ref, phase, spec, invalidate };
}

/** How long the shelf waits on a weak network before starting its 3D, so its picture is seen first. */
export const WEAK_SHELF_DELAY_MS = 1500;

export interface ShelfZone { key: string; label: string; value: string; onOpen(): void }
/**
 * The profile's trophy shelf: certificates, badges and outfits as 3D objects on a wooden shelf. Each of the three
 * zones is a real button over its part of the shelf (the same taps as the cards it replaces). Without WebGL the
 * buttons and their counts stay, over a drawn plank.
 */
export function TrophyShelf({ label, certificates, badges, outfits, zones }: { label: string; certificates: number; badges: { earned: number; total: number }; outfits: readonly string[]; zones: readonly [ShelfZone, ShelfZone, ShelfZone] }) {
  const key = `${certificates}|${badges.earned}/${badges.total}|${outfits.join(",")}`;
  // On a weak network the picture of the shelf shows first and the 3D (three.js and the scene) starts a moment
  // later, so the picture paints before anything downloads; on a normal network the 3D starts at once.
  const [go, setGo] = useState(() => !weakNet());
  useEffect(() => {
    if (go) return;
    const t = window.setTimeout(() => setGo(true), WEAK_SHELF_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [go]);
  const { ref, phase } = useHubScene<ViewSpec>(async (r, env) => {
    const { createShelf } = await import("./shelfScene");
    const rtl = typeof document !== "undefined" && getComputedStyle(document.documentElement).direction === "rtl";
    return createShelf(r, { certificates, badges, outfits, rtl }, env);
  }, [key], go);
  return (
    <section className={`trophy-shelf is-${phase}`} aria-label={label}>
      {/* The shelf's picture: shown while the 3D loads (and for good without WebGL), then it fades out under the live scene. */}
      <img className="ts-still" src={`${import.meta.env.BASE_URL}img/shelf-still.webp`} alt="" aria-hidden="true" draggable={false} decoding="async" />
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
