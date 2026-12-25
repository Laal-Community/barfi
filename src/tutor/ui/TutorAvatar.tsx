// Barfi in the session: the tutor-3d stage (src/tutor/stage/TutorAvatar: real 3D with viseme lip sync, blinks,
// expressions; a static picture only where 3D cannot run), fed by the session's phase, mood and LipSyncService.
// Exposes data-testid="tutor-stage" with data-renderer (webgl | fallback) and data-viseme while speaking (QA hooks).
import { useEffect, useRef, useState } from "react";
import { TutorAvatar as Stage, type AvatarState } from "../stage/TutorAvatar";
import type { Phase } from "../machine";
import type { LipSyncService, Mood } from "../types";

export function stateFor(phase: Phase): AvatarState {
  if (phase === "speaking") return "speaking";
  if (phase === "listening") return "listening";
  if (phase === "thinking" || phase === "starting" || phase === "ending") return "thinking";
  return "idle";
}

export interface TutorAvatarProps { phase: Phase; mood: Mood; lipsync: LipSyncService; className?: string; label?: string }

export function TutorAvatar({ phase, mood, lipsync, className = "", label }: TutorAvatarProps) {
  const box = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  const state = stateFor(phase);
  // the current viseme as a data attribute (tests and debugging), a few times a second while speaking
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (state !== "speaking") { el.dataset.viseme = "sil"; return; }
    const id = window.setInterval(() => { el.dataset.viseme = lipsync.speaking ? lipsync.frame().viseme : "sil"; }, 120);
    return () => window.clearInterval(id);
  }, [state, lipsync]);
  return (
    <div ref={box} className={`ta-box ${className}`} data-testid="tutor-stage" data-renderer={fallback ? "fallback" : "webgl"} data-viseme="sil">
      <Stage state={state} mood={phase === "review" ? "happy" : mood} lipsync={lipsync} label={label} onFallback={() => setFallback(true)} />
    </div>
  );
}
