// The cast in the app: each character drawn in real 3D (three/Live3D) playing the mood for its state, or its
// artwork (public/img) standing still where 3D can't run. Same props as the drawn SVG cast (Barfi.tsx, Kid.tsx).
import { useState, type ReactNode } from "react";
import type { LiveProps, LiveState } from "./Live";
import { kidForImage, type KidId } from "./Kid";
import { Live3D, StillArt } from "../three/Live3D";
import type { CharacterId } from "../three/CharacterStage";
import type { Mood } from "../three/moods";
import { Barfi as DrawnBarfi } from "./Barfi";
import { useStore } from "../store";
import { outfitAccessories } from "../lib/shop";

const base = () => (typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) || "/";
const IMG = { wave: "barfi-wave.webp", celebrate: "barfi-celebrate.webp", think: "barfi-think.webp" } as const;

/** Which of Barfi's three poses fits a state. */
export const barfiPose = (state: LiveState): keyof typeof IMG =>
  state === "correct" || state === "combo" || state === "streak" || state === "complete" ? "celebrate"
    : state === "think" || state === "curious" || state === "searching" || state === "wrong" || state === "sleepy" ? "think" : "wave";

/** The 3D mood for a state (moments.ts mapping): a reaction plays once, idle / think loop. */
export const moodFor = (state: LiveState): Mood =>
  state === "complete" ? "celebrate" : state === "wrong" ? "sad" : state === "correct" || state === "combo" || state === "streak" ? "cheer"
    : state === "wave" ? "wave" : state === "think" || state === "curious" || state === "searching" || state === "loading" ? "think"
      : state === "talk" ? "talk" : state === "sleepy" ? "sleepy" : "idle";

/** Kept for older imports: there is no CSS motion for characters any more (always ""). */
export const motionFor = (_state: LiveState): string => "";

/**
 * One character: drawn in real 3D (Live3D: the rigged model playing the mood for its state, a cheer when tapped),
 * or, where 3D can't run (no WebGL, reduced motion, too many stages on screen), the artwork standing still. Never the
 * flat picture moved with CSS. `still` forces the picture (tiny avatars, rows of faces).
 */
export function ArtCharacter({ src, state = "idle", className = "", label, tappable = true, onTap, still = false, frame = "body", outfit, stillArt }: LiveProps & { src: string; still?: boolean; frame?: "body" | "bust" | "auto"; outfit?: readonly string[]; stillArt?: ReactNode }) {
  const [tap, setTap] = useState(0);
  const who: CharacterId = kidForImage(src) ?? "barfi";
  const pic = stillArt ?? <StillArt src={src} />;
  if (still) return <span className={`char-art ${className}`} data-state={state} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>{pic}</span>;
  const mood = tap ? "cheer" : moodFor(state);
  return (
    <span className={`char-art ${className}`} data-state={state} onPointerDown={tappable ? () => { setTap((n) => n + 1); onTap?.(); } : undefined}>
      <Live3D who={who} mood={mood} play={`${state}-${tap}`} loop={tap ? false : undefined} frame={frame} confetti={false} label={label} still={pic} outfit={outfit} />
    </span>
  );
}

/**
 * Barfi in his shop outfit: `accessories` when given (the shop's try-on), otherwise what the learner has put on him.
 * In 3D the model wears it (three/outfit3d.ts); where 3D can't run, the drawn Barfi wears it in place of the picture.
 */
export function ArtBarfi({ accessories, className = "", ...rest }: LiveProps & { accessories?: readonly string[]; still?: boolean; frame?: "body" | "bust" | "auto" }) {
  const worn = useStore((s) => s.outfit);
  const wear = accessories ?? outfitAccessories(worn ?? []);
  const pose = barfiPose(rest.state ?? "idle");
  const dressed = wear.length > 0;
  return <ArtCharacter src={`${base()}img/${IMG[pose]}`} className={`art-barfi ${className}`} outfit={dressed ? wear : undefined}
    stillArt={dressed ? <DrawnBarfi state={rest.state ?? "idle"} accessories={wear} tappable={false} /> : undefined} {...rest} />;
}

/** A unit guide (ali, gulnaz, aryan, aida). */
export function ArtKid({ who, className = "", ...rest }: LiveProps & { who: KidId; still?: boolean; frame?: "body" | "bust" | "auto" }) {
  const file = who === "ali" ? "saad" : who === "aryan" ? "zaid" : who;
  return <ArtCharacter src={`${base()}img/char-${file}.webp`} className={`art-kid art-kid-${who} ${className}`} {...rest} />;
}
