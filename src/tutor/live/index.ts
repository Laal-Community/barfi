// Gemini Live call for the tutor (primary voice engine), with the recorded-turn flow as automatic fallback.
// openLive() builds the real browser pieces; LiveSession (session.ts) holds the logic and is tested with fakes.
import type { LipSyncService, LiveGrant } from "../types";
import { LiveCall } from "./call";
import { WebMic, WebPlayer, liveAudioSupported } from "./audio";
import { LiveLipFeed } from "./lip";
import { LiveSession, type LiveSessionEvents } from "./session";

export { LiveSession, fallbackPlan } from "./session";
export { LiveCallError } from "./call";
export { WebPlayer, liveAudioSupported } from "./audio";
export type { LiveFailKind } from "./protocol";

/** Live is on unless the build turns it off (VITE_TUTOR_LIVE=0) or this device can't do it. */
export function liveWanted(serverHasLive: boolean | null | undefined): boolean {
  const env = (import.meta.env?.VITE_TUTOR_LIVE as string | undefined)?.trim();
  return !!serverHasLive && env !== "0" && liveAudioSupported();
}

/** Opens the microphone and builds the session (not yet connected). Rejects with "mic" when the mic is refused. */
export async function openLive(grant: LiveGrant, player: WebPlayer, lipsync: LipSyncService, events: LiveSessionEvents): Promise<LiveSession> {
  const mic = await WebMic.open();
  return new LiveSession({
    call: new LiveCall(grant), player, mic, lip: new LiveLipFeed(lipsync),
    now: () => Date.now(), setTimer: (f, ms) => setTimeout(f, ms), clearTimer: (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
  }, events);
}
