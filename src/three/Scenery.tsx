// React side of the scenery scenes drawn by the shared renderer (hub.ts): the Home diorama, Barfi on the trail, the
// streak lantern and the profile shelf. three.js and each scene's code load only when the scene mounts (lazy chunks).
// Without WebGL a scene shows its CSS backdrop (sky gradient, a drawn lantern...) and never a character moved by CSS;
// with reduced motion it draws one still 3D frame.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { WebGLRenderer } from "three";
import { reducedMotion } from "../lib/fx";
import { now as clockNow } from "../lib/clock";
import { capDpr } from "./levels";
import { hasWebGL, isIOS, isLowEnd } from "./support";
import { characterState, type CharacterId } from "./CharacterStage";
import { portrait, StillArt } from "./Live3D";
import { kabulHour, lanternLook, phaseAt } from "./sky";
import type { HubCharacter } from "./hubCharacter";
import type { HubView, ViewSpec } from "./hub";
import type { DioramaHandle } from "./dioramaScene";
import type { LanternHandle } from "./lanternScene";
import type { Mood } from "./moods";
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
 * A character for a hub scene, or null (no model yet in the APK, no model at all, a failed download). The scene does
 * not wait for it: the scenery draws at once and the character steps in when ready (`onPending`: the APK is still
 * downloading its 3D, show its still picture meanwhile). `redraw` draws a fresh frame once the model and its face are
 * in, for a scene standing still (reduced motion).
 */
function sceneCharacter(who: CharacterId, r: WebGLRenderer, env: { lowEnd: boolean; calm: boolean }, opts: { outfit?: readonly string[]; onPending?(): void; redraw?(): void } = {}): Promise<HubCharacter | null> {
  return characterState(who).then(async (st) => {
    if (st === "pending") opts.onPending?.();
    if (st !== "3d") return null;
    const { hubCharacter } = await import("./hubCharacter");
    const c = await hubCharacter(who, r, { ...env, outfit: opts.outfit });
    if (c) { opts.redraw?.(); void c.ready.then(() => opts.redraw?.()); }
    return c;
  }).catch(() => null);
}

/** Kabul's sky phase now, refreshed every minute (for the CSS backdrop and data-phase). */
export function useSkyPhase() {
  const [phase, setPhase] = useState(() => phaseAt(kabulHour(clockNow())));
  useEffect(() => {
    const id = setInterval(() => setPhase(phaseAt(kabulHour(clockNow()))), 60_000);
    return () => clearInterval(id);
  }, []);
  return phase;
}

/**
 * The top of Home: a small 3D mountain diorama with Barfi standing in it. Sky by Kabul time, snow by streak.
 * Tap Barfi's world and he cheers. `children` sits over the bottom of the scene (the greeting).
 */
export function HomeDiorama({ streak, outfit, label, children }: { streak: number; outfit?: readonly string[]; label: string; children?: ReactNode }) {
  const phase = useSkyPhase();
  const [pending, setPending] = useState(false);
  const wear = (outfit ?? []).join(",");
  const redraw = useRef(() => {});
  const { ref, phase: state, spec, invalidate } = useHubScene<DioramaHandle>(async (r, env) => {
    const { createDiorama } = await import("./dioramaScene");
    return createDiorama(r, { streak, now: clockNow, ...env, barfi: sceneCharacter("barfi", r, env, { outfit: wear ? wear.split(",") : undefined, onPending: () => setPending(true), redraw: () => redraw.current() }) });
  }, [wear]);
  redraw.current = invalidate;
  useEffect(() => { spec.current?.setStreak(streak); invalidate(); }, [streak, spec]); // eslint-disable-line react-hooks/exhaustive-deps
  const [taps, setTaps] = useState(0);
  const tap = () => { setTaps((n) => n + 1); spec.current?.react((["cheer", "wave", "clap"] as Mood[])[taps % 3]); };
  return (
    <div className={`diorama is-${state}`} data-phase={phase} role="img" aria-label={label} onPointerDown={tap}>
      <div className="diorama-stage" ref={ref} aria-hidden="true">
        {/* the APK has not downloaded Barfi's 3D yet: his own picture, standing still (the owner's one exception) */}
        {pending && <span className="diorama-still"><StillArt src={portrait("barfi")} /></span>}
      </div>
      {children}
    </div>
  );
}

/** Barfi standing on the trail at the next lesson. `arrive` (a changing key) plays his arrival: a hop over from the last node. */
export function TrailBarfi({ arrive, from = 1 }: { arrive?: string | null; from?: -1 | 1 }) {
  const [pending, setPending] = useState(false);
  const redraw = useRef(() => {});
  const { ref, spec, invalidate } = useHubScene<ViewSpec & { arrive(dir: number): void; react(m: Mood): void }>(async (r, env) => {
    const { createTrailBarfi } = await import("./trailScene");
    return createTrailBarfi(r, { ...env, barfi: sceneCharacter("barfi", r, env, { onPending: () => setPending(true), redraw: () => redraw.current() }) });
  }, []);
  redraw.current = invalidate;
  useEffect(() => { if (arrive) { const id = setTimeout(() => spec.current?.arrive(from), 350); return () => clearTimeout(id); } }, [arrive, from, spec]);
  return (
    <span className="trail-barfi" ref={ref} aria-hidden="true" onPointerDown={() => spec.current?.react("cheer")}>
      {pending && <StillArt src={portrait("barfi")} />}
    </span>
  );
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
