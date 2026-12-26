// <TutorAvatar state="speaking" mood="happy" lipsync={ls} />: the voice tutor's Barfi. By default he is drawn live in
// WebGL (his rigged GLB, head and shoulders, lip sync, blinks, head and ear motion and expressions). For comparison a
// pre-rendered Barfi (RenderedAvatar: Blender renders of his own model and clips as video loops, with rendered mouths
// following the lip sync) sits behind a switch: ?avatar=rendered (sticks: saved as the hidden setting
// localStorage "barfi.tutorAvatar" = "rendered"; ?avatar=webgl switches back), or VITE_TUTOR_AVATAR=rendered.
// States: idle, listening, thinking, speaking. Where WebGL can't run (or keeps losing its context) his picture
// stands still in the same box: never a 2D stand-in moved with CSS (owner rule). three.js and the GLB load only when
// the avatar mounts (their own chunk). The render loop pauses while the avatar is off screen or the app is hidden.
import { useEffect, useRef, useState } from "react";
import type { LipSyncService, Mood } from "../types";
import { reducedMotion } from "../../lib/fx";
import { capDpr } from "../../three/levels";
import { hasWebGL, isIOS, isLowEnd, loadGlb, watchVisible } from "../../three/support";
import { StillArt } from "../../three/Live3D";
import { RenderedAvatar } from "./RenderedAvatar";
import { expressionForMood, EXPRESSIONS, type AvatarState, type Expression } from "./faceRig";
import type { TutorSceneHandle } from "./tutorScene";
import "./tutorAvatar.css";

export type { AvatarState, Expression };

export interface TutorAvatarProps {
  state: AvatarState;
  /** How Barfi feels: the conversation's mood (contract) or an expression directly. Listening and thinking pick
   *  their own faces unless told otherwise. */
  mood?: Mood | Expression | null;
  /** Drives the mouth while speaking (frame() is read once per rendered frame). */
  lipsync?: LipSyncService | null;
  className?: string;
  /** Accessible name; the state is announced through data-state for styling and tests. */
  label?: string;
  /** The 3D could not run and the picture is showing (for analytics or layout). */
  onFallback?: (why: "webgl" | "lost" | "error" | "video") => void;
  /** Force a renderer (tests, previews); by default tutorRenderer() decides. */
  renderer?: TutorRenderer;
}

export type TutorRenderer = "video" | "webgl";
/** The hidden setting that picks the pre-rendered Barfi ("rendered"; anything else is the live WebGL one). */
export const TUTOR_AVATAR_KEY = "barfi.tutorAvatar";
/** Which Barfi the tutor shows: live WebGL unless the pre-rendered one is asked for (URL ?avatar=rendered, which is
 *  remembered, the hidden setting, or VITE_TUTOR_AVATAR=rendered). ?avatar=webgl clears the setting. */
export function tutorRenderer(): TutorRenderer {
  try {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("avatar");
      if (q === "rendered" || q === "webgl") {
        if (q === "rendered") window.localStorage?.setItem(TUTOR_AVATAR_KEY, "rendered"); else window.localStorage?.removeItem(TUTOR_AVATAR_KEY);
        return q === "rendered" ? "video" : "webgl";
      }
      if (window.localStorage?.getItem(TUTOR_AVATAR_KEY) === "rendered") return "video";
    }
    const env = (typeof import.meta !== "undefined" && (import.meta.env?.VITE_TUTOR_AVATAR as string | undefined)) || "";
    if (env.trim() === "rendered") return "video";
  } catch { /* storage blocked */ }
  return "webgl";
}

/** How long the box stays empty while the 3D loads before his picture stands in (ms). */
export const TUTOR_WAIT_STILL_MS = 1200;
/** WebGL contexts lost in a row before the picture takes over for good. */
export const TUTOR_MAX_LOST = 3;

const base = () => (typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) || "/";
/** The still picture for a state (static: thinking has its own pose, everything else waves). */
export const tutorStill = (state: AvatarState) => `${base()}img/${state === "thinking" ? "barfi-think" : "barfi-wave"}.webp`;

const toExpression = (m: TutorAvatarProps["mood"]): Expression | null =>
  !m ? null : (EXPRESSIONS as readonly string[]).includes(m) ? (m as Expression) : expressionForMood(m as Mood);

type Phase = "wait" | "3d" | "still";

export function TutorAvatar(props: TutorAvatarProps) {
  const [renderer] = useState<TutorRenderer>(() => props.renderer ?? tutorRenderer());
  if (renderer === "webgl") return <WebGLAvatar {...props} />;
  // pre-rendered Barfi (behind the switch)
  const { state, mood, lipsync, className, label, onFallback } = props;
  return <RenderedAvatar state={state} expression={toExpression(mood)} lipsync={lipsync} className={className} label={label} still={tutorStill(state)} onFallback={onFallback} />;
}

/** The live WebGL Barfi (the default). */
export function WebGLAvatar({ state, mood, lipsync, className = "", label, onFallback }: TutorAvatarProps) {
  const host = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const handle = useRef<TutorSceneHandle | null>(null);
  const [phase, setPhase] = useState<Phase>(() => (hasWebGL() ? "wait" : "still"));
  const [showStill, setShowStill] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const lost = useRef(0);
  const expression = toExpression(mood);
  const want = useRef({ state, expression, lipsync });
  want.current = { state, expression, lipsync };
  const fallback = useRef(onFallback);
  fallback.current = onFallback;

  // the picture stands in only if the 3D takes a moment
  useEffect(() => {
    if (phase !== "wait") return;
    const t = window.setTimeout(() => setShowStill(true), TUTOR_WAIT_STILL_MS);
    return () => window.clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!hasWebGL()) { setPhase("still"); fallback.current?.("webgl"); return; }
    let gone = false, stopWatch: (() => void) | null = null;
    (async () => {
      const glb = await loadGlb("barfi");
      if (gone) return;
      if (!glb) throw new Error("no model");
      const { createTutorScene } = await import("./tutorScene");
      if (gone) return;
      // iPhones render fine with antialiasing; forcing low-end there gave jagged 'rippling' edges.
      const lowEnd = isLowEnd() && !isIOS(); // Safari reports few cores on every iPhone, which wrongly marked them low-end
      const h = await createTutorScene(el, glb, {
        dpr: lowEnd ? capDpr(window.devicePixelRatio, true) : Math.min(2, window.devicePixelRatio || 1), calm: reducedMotion(), lowEnd,
        onViseme: (v) => box.current?.setAttribute("data-viseme", v),
        onLost: () => {
          if (gone) return;
          if (++lost.current >= TUTOR_MAX_LOST) { setPhase("still"); fallback.current?.("lost"); }
          else setAttempt((n) => n + 1);   // a fresh context
        },
      });
      if (gone) { h.dispose(); return; }
      handle.current = h;
      const w = want.current;
      h.setState(w.state, w.expression);
      h.setLip(w.lipsync ? () => w.lipsync!.frame() : null);
      stopWatch = watchVisible(el, (on) => h.setRunning(on));
      setPhase("3d");
    })().catch(() => { if (!gone) { setPhase("still"); fallback.current?.("error"); } });
    return () => { gone = true; stopWatch?.(); handle.current?.dispose(); handle.current = null; };
  }, [attempt]);

  useEffect(() => { handle.current?.setState(state, expression); }, [state, expression]);
  useEffect(() => { const ls = lipsync; handle.current?.setLip(ls ? () => ls.frame() : null); }, [lipsync]);

  const still = phase === "still" || (phase === "wait" && showStill);
  return (
    <div ref={box} className={`tutor-avatar is-${phase} ${className}`} data-testid="tutor-stage" data-renderer={phase === "3d" ? "webgl" : phase === "still" ? "fallback" : "loading"}
      data-state={state} data-expression={expression ?? ""} role="img" aria-label={label}>
      <div ref={host} className="tutor-avatar-stage" aria-hidden="true" />
      {still ? <StillArt className="tutor-avatar-still" src={tutorStill(state)} /> : null}
    </div>
  );
}
