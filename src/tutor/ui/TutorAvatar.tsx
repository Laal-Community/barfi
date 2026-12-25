// Barfi in the session: the tutor's real 3D Barfi (src/tutor/stage/TutorAvatar: viseme lip sync from the
// LipSyncService, blinks, head/ear motion, expressions), with his static 2D picture only where 3D cannot run.
// This wrapper maps the session phase to the avatar's state and keeps the session screens unchanged.
import { TutorAvatar as Stage, type AvatarState, type Expression } from "../stage/TutorAvatar";
import type { Phase } from "../machine";
import type { LipSyncService, Mood } from "../types";

/** The avatar state for a session phase. */
export function avatarStateFor(phase: Phase): AvatarState {
  if (phase === "speaking") return "speaking";
  if (phase === "listening") return "listening";
  if (phase === "thinking" || phase === "starting" || phase === "ending") return "thinking";
  return "idle"; // idle, ready, review, error
}

/** The expression for a phase and the reply's mood (the review is always a happy Barfi). */
export function expressionFor(phase: Phase, mood: Mood): Mood | Expression {
  if (phase === "review") return "happy";
  if (phase === "listening") return "listening";
  return mood;
}

export interface TutorAvatarProps { phase: Phase; mood: Mood; lipsync: LipSyncService; className?: string }

export function TutorAvatar({ phase, mood, lipsync, className = "" }: TutorAvatarProps) {
  const state = avatarStateFor(phase);
  return <Stage state={state} mood={expressionFor(phase, mood)} lipsync={state === "speaking" ? lipsync : null} className={`ta-barfi ${className}`} label="Barfi" />;
}
