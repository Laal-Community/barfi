// <RenderedAvatar state="speaking" lipsync={ls} />: the tutor's Barfi as pre-rendered video loops (Blender renders of
// his own model, clips and face; see renderedRig.ts), so his face never shimmers the way live WebGL did on iPhones.
// One muted, inline <video> per clip, crossfaded by state. While he talks, a canvas over the talking loop draws the
// rendered mouth of the current viseme at that video frame's position, so his mouth follows the speech.
// If video can't play at all his still picture stands in the same box. Autoplay blocked (iOS Low Power Mode): the
// first frame shows and play is retried on the next touch.
import { useEffect, useRef, useState } from "react";
import type { LipSyncService } from "../types";
import { StillArt } from "../../three/Live3D";
import { watchVisible } from "../../three/support";
import type { AvatarState, Expression } from "./faceRig";
import { clipFor, frameAt, mouthDraw, spriteCell, NO_MOUTH, RENDERED_CLIPS, RENDERED_FADE_MS, TALK_HOLD_MS, type MouthMeta, type RenderedClip } from "./renderedRig";

const base = () => (typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) || "/";
export const renderedDir = () => `${base()}3d/tutor/render/`;
export type StageTheme = "light" | "dark";
export const renderedSrc = (clip: RenderedClip, theme: StageTheme, ext: "mp4" | "webm" = "mp4") => `${renderedDir()}barfi-${clip}-${theme}.${ext}`;

/** Can this browser play the rendered loops (H.264 MP4)? */
export function canPlayRendered(): boolean {
  if (typeof document === "undefined") return false;
  try { return !!document.createElement("video").canPlayType?.('video/mp4; codecs="avc1.4d401e"'); } catch { return false; }
}

const themeNow = (): StageTheme => (typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export interface RenderedAvatarProps {
  state: AvatarState;
  expression: Expression | null;
  lipsync?: LipSyncService | null;
  className?: string;
  label?: string;
  still: string;
  onFallback?: (why: "video") => void;
}

type VFC = (now: number, meta: { mediaTime: number }) => void;
type VideoWithVFC = HTMLVideoElement & { requestVideoFrameCallback?: (cb: VFC) => number; cancelVideoFrameCallback?: (id: number) => void };

export function RenderedAvatar({ state, expression, lipsync, className = "", label, still, onFallback }: RenderedAvatarProps) {
  const [ok, setOk] = useState(canPlayRendered);
  const [theme, setTheme] = useState<StageTheme>(themeNow);
  const [talking, setTalking] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const vids = useRef<Partial<Record<RenderedClip, HTMLVideoElement | null>>>({});
  const canvas = useRef<HTMLCanvasElement>(null);
  const lip = useRef(lipsync);
  lip.current = lipsync;
  const fallback = useRef(onFallback);
  fallback.current = onFallback;
  const clip = clipFor(state, talking);
  const active = useRef(clip);
  active.current = clip;
  const running = useRef(true);

  useEffect(() => { if (!ok) fallback.current?.("video"); }, [ok]);

  // follow the app's light / dark theme (the loops are rendered on each stage background)
  useEffect(() => {
    if (typeof MutationObserver !== "function") return;
    const mo = new MutationObserver(() => setTheme(themeNow()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);

  // talking or not, from the lip sync service (pauses settle to idle after a short hold)
  useEffect(() => {
    if (state !== "speaking" || !lipsync) { setTalking(state === "speaking"); return; }
    let quietSince = 0, id = 0, on = true;
    const tick = () => {
      const ls = lip.current;
      const now = performance.now();
      const speaking = !ls || ls.speaking;
      if (speaking) quietSince = 0; else if (!quietSince) quietSince = now;
      const next = speaking || now - quietSince < TALK_HOLD_MS;
      if (next !== on) { on = next; setTalking(next); }
      id = window.setTimeout(tick, 100);
    };
    setTalking(true);
    tick();
    return () => window.clearTimeout(id);
  }, [state, lipsync]);

  // play the active clip, pause the others once the fade is over
  useEffect(() => {
    if (!ok) return;
    const v = vids.current[clip];
    if (!v) return;
    if (clip !== "talking") { try { v.currentTime = 0; } catch { /* not loaded yet */ } }
    if (running.current) v.play()?.catch(() => armRetry());
    const t = window.setTimeout(() => {
      for (const c of RENDERED_CLIPS) if (c !== active.current) vids.current[c]?.pause();
    }, RENDERED_FADE_MS + 60);
    return () => window.clearTimeout(t);
  }, [clip, ok, theme]);

  // autoplay refused (Low Power Mode): the first frame shows; retry on the next touch
  const retryArmed = useRef(false);
  const armRetry = () => {
    if (retryArmed.current || typeof window === "undefined") return;
    retryArmed.current = true;
    const go = () => { retryArmed.current = false; window.removeEventListener("pointerdown", go); if (running.current) vids.current[active.current]?.play()?.catch(() => undefined); };
    window.addEventListener("pointerdown", go, { once: true });
  };

  // off screen or app hidden: pause
  useEffect(() => {
    const el = box.current;
    if (!el || !ok) return;
    return watchVisible(el, (on) => {
      running.current = on;
      const v = vids.current[active.current];
      if (!v) return;
      if (on) v.play()?.catch(() => armRetry()); else v.pause();
    });
  }, [ok]);

  // the mouth: sprites of the current viseme at the talking video's frame
  useEffect(() => {
    if (!ok || state !== "speaking") return;
    const cv = canvas.current, v = vids.current.talking as VideoWithVFC | null | undefined;
    const ctx = cv?.getContext?.("2d");
    if (!cv || !v || !ctx) return;
    let gone = false, meta: MouthMeta | null = null, raf = 0, vfc = 0;
    const sheets: HTMLImageElement[] = [];
    let last = "";
    const draw = (mediaTime: number) => {
      if (!meta) return;
      const f = frameAt(mediaTime, meta.fps, meta.frames);
      const ls = lip.current;
      const d = ls && active.current === "talking" ? mouthDraw(ls.frame().weights, meta) : NO_MOUTH;
      const key = `${f}|${d.a}|${d.b}|${d.alphaA.toFixed(2)}|${d.alphaB.toFixed(2)}`;
      if (key === last) return;
      last = key;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const [x, y] = meta.xy[f] ?? [0, 0];
      const [sx, sy] = spriteCell(f, meta);
      for (const [i, a] of [[d.a, d.alphaA], [d.b, d.alphaB]] as const) {
        const img = i >= 0 ? sheets[i] : undefined;
        if (!img || !img.complete || !img.naturalWidth || a <= 0) continue;
        ctx.globalAlpha = a;
        ctx.drawImage(img, sx, sy, meta.w, meta.h, x, y, meta.w, meta.h);
      }
      ctx.globalAlpha = 1;
    };
    const loopVfc: VFC = (_n, m) => { if (gone) return; draw(m.mediaTime); vfc = v.requestVideoFrameCallback!(loopVfc); };
    // between video frames the viseme still changes: redraw from rAF with the video's clock too
    const loopRaf = () => { if (gone) return; draw(v.currentTime); raf = requestAnimationFrame(loopRaf); };
    fetch(`${renderedDir()}barfi-mouth.json`).then((r) => r.json()).then((m: MouthMeta) => {
      if (gone) return;
      meta = m;
      cv.width = m.res; cv.height = m.res;
      for (const s of m.shapes) { const img = new Image(); img.decoding = "async"; img.src = `${renderedDir()}barfi-mouth-${s}.webp`; sheets.push(img); }
      if (v.requestVideoFrameCallback) vfc = v.requestVideoFrameCallback(loopVfc);
      raf = requestAnimationFrame(loopRaf);
    }).catch(() => undefined);
    return () => { gone = true; cancelAnimationFrame(raf); if (vfc) v.cancelVideoFrameCallback?.(vfc); ctx.clearRect(0, 0, cv.width, cv.height); };
  }, [ok, state, theme]);

  const phase = ok ? "video" : "still";
  return (
    <div ref={box} className={`tutor-avatar is-${phase} ${className}`} data-testid="tutor-stage" data-renderer={ok ? "video" : "fallback"}
      data-state={state} data-clip={clip} data-expression={expression ?? ""} role="img" aria-label={label}>
      {ok ? (
        <div className="tutor-avatar-stage tutor-rendered" aria-hidden="true">
          {RENDERED_CLIPS.map((c) => (
            <div key={c} className={`tutor-rendered-layer${c === clip ? " on" : ""}`} data-clip={c}>
              <video ref={(el) => { vids.current[c] = el; if (el) { el.muted = true; el.setAttribute("muted", ""); } }} className="tutor-rendered-video" key={`${c}-${theme}`}
                src={renderedSrc(c, theme)} muted playsInline loop autoPlay={c === clip} preload="auto" disablePictureInPicture
                webkit-playsinline="true" x-webkit-airplay="deny" onError={() => setOk(false)} />
              {c === "talking" ? <canvas ref={canvas} className="tutor-rendered-mouth" /> : null}
            </div>
          ))}
        </div>
      ) : <StillArt className="tutor-avatar-still" src={still} />}
    </div>
  );
}
