// Shared audio controls for every voice (device or cloud): mute, and the last line for "replay".
// Mute keeps Barfi talking silently (the mouth still moves and the transcript still shows), so the conversation flow
// and the lip-sync timing do not change; the cloud voice mutes at once, the device voice from its next sentence.

export interface AudioControls {
  readonly muted: boolean;
  setMuted(m: boolean): void;
  subscribe(f: (muted: boolean) => void): () => void;
}

const MUTE_KEY = "barfi.tutor.muted";

export function createAudioControls(persist = true): AudioControls {
  const ls = (): Storage | null => { try { return persist ? ((globalThis as unknown as { localStorage?: Storage }).localStorage ?? null) : null; } catch { return null; } };
  let muted = (() => { try { return ls()?.getItem(MUTE_KEY) === "1"; } catch { return false; } })();
  const subs = new Set<(m: boolean) => void>();
  return {
    get muted() { return muted; },
    setMuted(m: boolean) {
      if (m === muted) return;
      muted = m;
      try { ls()?.setItem(MUTE_KEY, m ? "1" : "0"); } catch { /* private mode */ }
      subs.forEach((f) => f(m));
    },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
  };
}

/** The app-wide controls the tutor screen binds its mute button to. */
export const audioControls: AudioControls = createAudioControls();
