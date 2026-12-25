// The optional cloud voice (api/tutor.ts "tts": Google Cloud TTS or Azure, only when the server has a key) and the
// audio player it plays through. Works the same on the website and inside the Android app's WebView (an <audio>
// element). Lip sync follows the audio element's real playback position, with Google's exact word times when given.
import type { AudioPlaybackService, SpeakOutcome, SpeechSynthesisService, TutorConversationService } from "../types";

export class HtmlAudioPlayback implements AudioPlaybackService {
  private el: HTMLAudioElement | null = null;
  private startedP: Promise<void> = Promise.resolve();
  private stopFn: (() => void) | null = null;
  play(src: string): Promise<SpeakOutcome> {
    this.stop();
    const el = new Audio();
    el.preload = "auto";
    el.src = src;
    this.el = el;
    let onStart: () => void = () => {};
    this.startedP = new Promise<void>((r) => { onStart = r; });
    return new Promise<SpeakOutcome>((resolve) => {
      let done = false;
      const end = (o: SpeakOutcome) => { if (done) return; done = true; onStart(); resolve(o); };
      el.onplaying = () => onStart();
      el.onended = () => end("done");
      el.onerror = () => end("error");
      this.stopFn = () => { el.pause(); end("stopped"); };
      el.play().catch(() => end("error"));
    });
  }
  position() { return this.el?.currentTime ?? 0; }
  started() { return this.startedP; }
  stop() { const f = this.stopFn; this.stopFn = null; f?.(); if (this.el) { this.el.removeAttribute("src"); this.el = null; } }
}

const b64ToBlobUrl = (b64: string, mime: string) => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: mime }));
};

/** A cloud voice for one session (it needs the session token: the server only voices lines for live sessions). */
export function cloudSynthesis(api: TutorConversationService, token: () => string | null, player: AudioPlaybackService = new HtmlAudioPlayback()): SpeechSynthesisService {
  let stopped = false;
  return {
    kind: "cloud",
    available: async () => typeof Audio === "function",
    async speak(text, { rate, lipsync }) {
      stopped = false;
      const tk = token();
      if (!tk) return "error";
      const r = await api.tts({ token: tk, text, rate });
      if (!r.ok || stopped) return stopped ? "stopped" : "error";
      const url = b64ToBlobUrl(r.value.audio, r.value.mime);
      try {
        const playing = player.play(url);
        await player.started();
        if (!stopped) {
          lipsync.begin(text, rate, () => player.position());
          if (r.value.words) lipsync.setWords(r.value.words);
        }
        return await playing;
      } finally { lipsync.end(); URL.revokeObjectURL(url); }
    },
    stop() { stopped = true; player.stop(); },
  };
}
