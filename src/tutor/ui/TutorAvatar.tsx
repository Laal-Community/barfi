// Barfi in the session: real 3D (Live3D / CharacterStage) playing a clip that fits the state, with the static 2D
// portrait only where 3D cannot run (no WebGL, weak device). Lip sync: the LipSyncService is handed to the 3D stage
// (src/tutor/stage/, Agent 4); this wrapper keeps the slot so the session screen does not change when it lands.
import { mascotImg } from "../../components/ui";
import { Live3D } from "../../three/Live3D";
import type { Phase } from "../machine";
import type { LipSyncService, Mood } from "../types";

/** The body clip for each state (mood names from src/three/moods.ts; Barfi's GLB has idle, think, encourage, surprised, cheer, clap…). */
export function clipFor(phase: Phase, mood: Mood): string {
  if (phase === "thinking" || phase === "starting") return "think";
  if (phase === "ending") return "clap";
  if (phase === "review") return "cheer";
  if (phase === "speaking") return mood === "encourage" ? "encourage" : mood === "confused" ? "surprised" : mood === "happy" ? "encourage" : "idle";
  return "idle"; // ready, listening
}

export interface TutorAvatarProps { phase: Phase; mood: Mood; lipsync: LipSyncService; className?: string }

export function TutorAvatar({ phase, mood, className = "" }: TutorAvatarProps) {
  const clip = clipFor(phase, mood);
  return (
    <Live3D who="barfi" mood={clip} play={`${phase}-${clip}`} loop={phase !== "ending" && phase !== "review"} frame="bust" confetti={false}
      className={`ta-barfi ${className}`} still={<img src={mascotImg(phase === "thinking" ? "think" : "wave")} alt="" className="ta-still" />} />
  );
}
