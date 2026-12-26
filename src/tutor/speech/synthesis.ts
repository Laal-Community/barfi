// Website text-to-speech over the browser's speechSynthesis.
//
//  * best English voice (voices.ts), remembered between sessions; adjustable rate (0.6..1.3, contract);
//  * word "boundary" events drive the lip sync (re-anchoring it on every word); engines without boundaries still get
//    a re-anchor at each sentence start, and LipSync's estimate fills the rest;
//  * Chrome's ~15-second cutoff (Chromium issue 41294170: network voices stop mid-utterance with no end event):
//    every line is spoken as short sentence-sized utterances, and on desktop Chromium with a network voice a
//    pause()+resume() keep-alive runs while speaking (never on Android, where pause() cancels);
//  * a watchdog ends an utterance whose "end" never comes, and utterances are kept referenced (Chrome may garbage
//    collect them and skip "end");
//  * iOS Safari only speaks after a tap: call unlockWebSpeech() from the learner's first tap.
import type { SpeakOptions, SpeakOutcome, SpeechSynthesisService } from "../types";
import { audioControls, type AudioControls } from "./controls";
import { detectCapabilities } from "./env";
import { loadVoices, pickEnglishVoice } from "./voices";

export const RATE_MIN = 0.6, RATE_MAX = 1.3;
export const clampRate = (r: number) => (Number.isFinite(r) ? Math.min(RATE_MAX, Math.max(RATE_MIN, r)) : 1);

export interface SpeechChunk { text: string; offset: number }

/** Splits a line into sentence-sized pieces (each <= max chars where possible), keeping char offsets into the line. */
export function splitForSpeech(text: string, max = 160): SpeechChunk[] {
  const out: SpeechChunk[] = [];
  const push = (s: number, e: number) => {
    const raw = text.slice(s, e);
    const lead = raw.length - raw.trimStart().length;
    const t = raw.trim();
    if (t) out.push({ text: t, offset: s + lead });
  };
  // sentence ends: . ! ? … followed by space (or end); also line breaks
  const re = /[.!?…]+["')\]]*(\s+|$)|\n+/g;
  let start = 0, m: RegExpExecArray | null;
  const sentences: [number, number][] = [];
  while ((m = re.exec(text))) { const end = m.index + m[0].length; sentences.push([start, end]); start = end; if (!m[0].length) re.lastIndex++; }
  if (start < text.length) sentences.push([start, text.length]);
  for (const [s, e] of sentences) {
    if (e - s <= max) { push(s, e); continue; }
    // long sentence: break after commas/semicolons, else at the last space before max
    let a = s;
    while (e - a > max) {
      const window = text.slice(a, a + max);
      let cut = Math.max(window.lastIndexOf(", "), window.lastIndexOf("; "), window.lastIndexOf(": "));
      cut = cut > max * 0.4 ? cut + 2 : window.lastIndexOf(" ") + 1;
      if (cut <= 0) cut = max;
      push(a, a + cut);
      a += cut;
    }
    push(a, e);
  }
  return out;
}

/** Rough seconds a chunk takes to say (for the watchdog). */
export const estimateSeconds = (text: string, rate: number) => (text.length / 14) / Math.max(0.5, rate);

type Utt = SpeechSynthesisUtterance;
interface SynthLike {
  speak(u: Utt): void; cancel(): void; pause(): void; resume(): void;
  getVoices(): SpeechSynthesisVoice[]; speaking?: boolean;
  addEventListener?(t: "voiceschanged", f: () => void): void; removeEventListener?(t: "voiceschanged", f: () => void): void;
}
const synth = (): SynthLike | null => (globalThis as unknown as { speechSynthesis?: SynthLike }).speechSynthesis ?? null;
const UttCtor = (): (new (t: string) => Utt) | null => (globalThis as unknown as { SpeechSynthesisUtterance?: new (t: string) => Utt }).SpeechSynthesisUtterance ?? null;
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Speak nothing, silently, inside a tap: iOS Safari then allows later speech without a gesture. */
export function unlockWebSpeech(): void {
  const s = synth(), U = UttCtor();
  if (!s || !U) return;
  try { const u = new U(" "); u.volume = 0; s.speak(u); } catch { /* not allowed */ }
}

export interface WebSynthesisOptions { controls?: AudioControls; pitch?: number; keepAliveMs?: number; maxChunk?: number }

export function createWebSynthesis(o: WebSynthesisOptions = {}): SpeechSynthesisService & { readonly speaking: boolean } {
  const controls = o.controls ?? audioControls;
  let run = 0;
  let current: { finish(x: SpeakOutcome): void } | null = null;
  const keep: Utt[] = [];

  return {
    kind: "web",
    get speaking() { return !!current; },
    available: async () => { const c = detectCapabilities(); return c.synthesis && !c.isAndroidWebView; },
    async speak(text: string, opts: SpeakOptions): Promise<SpeakOutcome> {
      const s = synth(), U = UttCtor();
      if (!s || !U) { opts.onEnd?.("error"); return "error"; }
      current?.finish("stopped");
      const id = ++run;
      try { s.cancel(); } catch { /* none */ }
      const caps = detectCapabilities();
      const rate = clampRate(opts.rate);
      const voice = pickEnglishVoice(await loadVoices(s), { preferLocal: caps.isAndroid, wantLang: opts.lang });
      if (id !== run) { opts.onEnd?.("stopped"); return "stopped"; }
      const chunks = splitForSpeech(text, o.maxChunk ?? 160);
      if (!chunks.length) { opts.onEnd?.("done"); return "done"; }
      const keepAlive = caps.isDesktopChromium && voice?.localService === false;

      return new Promise<SpeakOutcome>((resolve) => {
        let settled = false, t0 = 0, began = false, i = 0;
        let watchdog: ReturnType<typeof setTimeout> | null = null;
        let alive: ReturnType<typeof setInterval> | null = null;
        const clock = () => (t0 ? (now() - t0) / 1000 : 0);
        const finish = (x: SpeakOutcome) => {
          if (settled) return;
          settled = true;
          if (watchdog) clearTimeout(watchdog);
          if (alive) clearInterval(alive);
          keep.length = 0;
          if (current === me) current = null;
          if (x === "stopped") { try { s.cancel(); } catch { /* none */ } }
          opts.lipsync.end();
          opts.onEnd?.(x);
          resolve(x);
        };
        const me = { finish };
        current = me;
        const next = () => {
          if (settled || id !== run) return;
          if (i >= chunks.length) return finish("done");
          const c = chunks[i++];
          const u = new U(c.text);
          keep.push(u);
          u.lang = voice?.lang ?? opts.lang;
          if (voice) u.voice = voice;
          u.rate = rate; u.pitch = o.pitch ?? 1.05; u.volume = controls.muted ? 0 : 1;
          let ended = false;
          const done = () => { if (ended) return; ended = true; if (watchdog) clearTimeout(watchdog); next(); };
          u.onstart = () => {
            if (settled) return;
            if (!began) { began = true; t0 = now(); opts.lipsync.begin(text, rate, clock); opts.onStart?.(); }
            else opts.lipsync.word(c.offset);
            if (watchdog) clearTimeout(watchdog);
            watchdog = setTimeout(() => { if (ended) return; ended = true; try { s.cancel(); } catch { /* none */ } ended = false; done(); }, (estimateSeconds(c.text, rate) * 2 + 4) * 1000);
          };
          u.onboundary = (e: SpeechSynthesisEvent) => {
            if (settled || (e.name && e.name !== "word")) return;
            const at = c.offset + (e.charIndex ?? 0);
            const len = typeof e.charLength === "number" && e.charLength > 0 ? e.charLength : (/^\S+/.exec(text.slice(at))?.[0].length ?? 0);
            opts.lipsync.word(at, len);
            opts.onWord?.(at, len);
          };
          u.onend = done;
          u.onerror = (e: SpeechSynthesisErrorEvent) => {
            if (ended) return; // our own cancel after a watchdog
            if (e.error === "interrupted" || e.error === "canceled") return finish(id === run ? "stopped" : "stopped");
            finish("error");
          };
          try { s.resume(); s.speak(u); } catch { return finish("error"); }
          // If onstart never comes (blocked autoplay on iOS, dead engine), do not hang the conversation.
          if (!began && i === 1) watchdog = setTimeout(() => { if (!began) finish("error"); }, 6000);
        };
        if (keepAlive) alive = setInterval(() => { try { if (s.speaking !== false) { s.pause(); s.resume(); } } catch { /* none */ } }, o.keepAliveMs ?? 10_000);
        next();
      });
    },
    stop() {
      run++;
      const c = current; current = null;
      c?.finish("stopped");
      try { synth()?.cancel(); } catch { /* none */ }
    },
  };
}

export const webSynthesis = createWebSynthesis();
