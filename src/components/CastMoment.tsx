// Barfi's friends react on the quiet screens: empty lists, loading, offline, errors and sign-in nudges. Each kind of
// moment has its own friend and a fitting expression, in real 3D (three/Live3D); the APK shows that friend's own
// picture standing still only until their 3D has downloaded. Never a picture moved with CSS.
import { Live3D, portrait, StillArt } from "../three/Live3D";
import type { CharacterId } from "../three/CharacterStage";
import type { Mood } from "../three/moods";

export type CastKind = "loading" | "empty" | "search" | "offline" | "error" | "signedout" | "notfound" | "soon";

/** Who appears for each moment, and how they look (moods fall back through moods.ts when a clip is missing). */
export const CAST: Readonly<Record<CastKind, { who: CharacterId; mood: Mood }>> = {
  loading: { who: "barfi", mood: "think" },
  empty: { who: "aida", mood: "encourage" },
  search: { who: "aryan", mood: "think" },
  offline: { who: "gulnaz", mood: "sad" },
  error: { who: "ali", mood: "surprised" },
  signedout: { who: "aida", mood: "wave" },
  notfound: { who: "aryan", mood: "surprised" },
  soon: { who: "gulnaz", mood: "clap" },
};

export function CastMoment({ kind, who, className = "" }: { kind: CastKind; who?: CharacterId; className?: string }) {
  const c = CAST[kind];
  const w = who ?? c.who;
  return <Live3D who={w} mood={c.mood} loop={c.mood === "think" ? true : undefined} confetti={false} className={`cast-moment cast-${kind} ${className}`} still={<StillArt src={portrait(w)} />} />;
}
