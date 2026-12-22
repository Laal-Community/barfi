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
import { kabulHour, phaseAt } from "./sky";
import type { HubCharacter } from "./hubCharacter";
import type { HubView, ViewSpec } from "./hub";
import type { DioramaHandle } from "./dioramaScene";
import type { Mood } from "./moods";
import "./three.css";

type Phase = "wait" | "live" | "off";

/** Mounts a hub scene in the returned ref's element; `make` builds it (it may import its scene module lazily). */
export function useHubScene<T extends ViewSpec>(make: (r: WebGLRenderer, env: { lowEnd: boolean; calm: boolean; dpr: number }) => Promise<T> | T, deps: readonly unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("wait");
  const spec = useRef<T | null>(null);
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
      setPhase("live");
    }).catch(() => { if (!gone) setPhase("off"); });
    return () => { gone = true; view?.dispose(); spec.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { ref, phase, spec };
}

/** A character for a hub scene, or null (no model yet in the APK, no model at all, a failed download). */
async function sceneCharacter(who: CharacterId, r: WebGLRenderer, env: { lowEnd: boolean; calm: boolean }, outfit?: readonly string[]): Promise<HubCharacter | null> {
  const st = await characterState(who);
  if (st !== "3d") return null;
  const { hubCharacter } = await import("./hubCharacter");
  return hubCharacter(who, r, { ...env, outfit });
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
  const { ref, phase: state, spec } = useHubScene<DioramaHandle>(async (r, env) => {
    const { createDiorama } = await import("./dioramaScene");
    const st = await characterState("barfi");
    if (st === "pending") setPending(true);
    return createDiorama(r, { streak, now: clockNow, ...env, barfi: sceneCharacter("barfi", r, env, wear ? wear.split(",") : undefined) });
  }, [wear]);
  useEffect(() => { spec.current?.setStreak(streak); }, [streak, spec]);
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
  const { ref, spec } = useHubScene<ViewSpec & { arrive(dir: number): void; react(m: Mood): void }>(async (r, env) => {
    const { createTrailBarfi } = await import("./trailScene");
    const st = await characterState("barfi");
    if (st === "pending") setPending(true);
    return createTrailBarfi(r, { ...env, barfi: sceneCharacter("barfi", r, env) });
  }, []);
  useEffect(() => { if (arrive) { const id = setTimeout(() => spec.current?.arrive(from), 350); return () => clearTimeout(id); } }, [arrive, from, spec]);
  return (
    <span className="trail-barfi" ref={ref} aria-hidden="true" onPointerDown={() => spec.current?.react("cheer")}>
      {pending && <StillArt src={portrait("barfi")} />}
    </span>
  );
}
