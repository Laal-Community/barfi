// The live five-minute session: Barfi large in 3D, the clock, the state, captions, and the controls (mic with a clear
// "on" indicator and an immediate stop, mute, replay, typing, Dari/Pashto explanation, transcript, speed, end).
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLang } from "../../components/ui";
import { TUTOR, type TutorText } from "../../i18n/tutor";
import { fd } from "../../lib/text";
import { isNative } from "../../lib/platform";
import { formatClock, progress } from "../timer";
import { TutorAvatar } from "./TutorAvatar";
import { TIcon } from "./icons";
import type { useTutor, Notice } from "./useTutor";

type Tutor = ReturnType<typeof useTutor>;

export function noticeText(n: Notice, tt: TutorText): string | null {
  if (!n) return null;
  if (n in tt.problems) return tt.problems[n as keyof TutorText["problems"]];
  switch (n) {
    case "no-stt": case "unsupported": return tt.noStt;
    case "denied": return isNative() ? tt.micDeniedAndroid : tt.micDenied;
    case "nothing": return tt.heardNothing;
    case "network": return tt.sttNetwork;
    case "busy": return tt.sttBusy;
    case "no-voice": return tt.noVoice;
    case "interrupted": return tt.interrupted;
    case "other-tab": return tt.otherTab;
    default: return tt.problems.error;
  }
}

export function TutorSession({ tutor }: { tutor: Tutor }) {
  const lang = useLang();
  const tt = TUTOR[lang];
  const { view } = tutor;
  const { phase, active, last, settings, caps } = view;
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [confirmEnd, setConfirmEnd] = useState(false);
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const canType = typing || caps.stt === false;
  const listening = phase === "listening";
  const busy = phase === "thinking" || phase === "starting";
  const ready = phase === "ready";
  // in a Gemini Live call the learner's turn is "listening" (the microphone stays open): typing and explain work then too
  const canAct = ready || (view.engine === "live" && listening);

  useEffect(() => { transcriptEnd.current?.scrollIntoView({ block: "end" }); }, [active?.history.length, settings.showTranscript]);

  const submit = (e: FormEvent) => { e.preventDefault(); const q = draft.trim(); if (!q || !canAct) return; setDraft(""); void tutor.send(q); };
  const pct = active ? progress(active.startedAt, active.deadline, active.offset) : 0;
  const state = phase === "speaking" || phase === "ready" || phase === "listening" || phase === "thinking" || phase === "starting" || phase === "ending" ? phase : "ready";
  const notice = noticeText(view.notice, tt);
  const mic = () => (listening ? tutor.stopListening() : void tutor.listen());

  return (
    <div className={`tutor-session ts-${phase}`} data-phase={phase} data-engine={view.engine} data-testid="tutor-screen">
      <header className="ts-top">
        <button className="ts-end" data-testid="tutor-end" onClick={() => setConfirmEnd(true)} aria-label={tt.endSession} disabled={phase === "ending"}><TIcon name="close" /></button>
        <div className="ts-clock" role="timer" data-testid="tutor-timer" aria-label={`${tt.timeLeft} ${fd(formatClock(view.remaining))}`}>
          <strong>{fd(formatClock(view.remaining))}</strong>
          <span className="ts-bar" aria-hidden="true" data-testid="tutor-progress"><i style={{ transform: `scaleX(${1 - pct})` }} /></span>
        </div>
        <span className={`ts-state st-${state}`} aria-live="polite">{tt.states[state]}</span>
      </header>

      <div className="ts-stage">
        <span className="ts-halo" aria-hidden="true" />
        <TutorAvatar phase={phase} mood={view.mood} lipsync={view.lipsync} />
        {listening && <span className="ts-mic-on" role="status" data-testid="tutor-mic-on"><i aria-hidden="true" />{tt.micOn}</span>}
        {view.wrapUp && <span className="ts-wrap">{tt.wrapUp}</span>}
      </div>

      <section className="ts-captions" aria-live="polite">
        {busy ? <p className="ts-dots" aria-label={tt.states.thinking}><i /><i /><i /></p>
          : last && <p className="ts-say" dir="ltr" lang="en">{last.say}</p>}
        {!busy && last?.explain && <p className="ts-explain">{last.explain}</p>}
        {!busy && last?.correction && (
          <div className={`ts-correction${last.correction.severity === "major" ? " major" : ""}`} data-testid="tutor-correction" data-severity={last.correction.severity ?? "minor"}>
            <b>{tt.correction}</b>
            <span><small>{tt.youSaid}:</small> <s dir="ltr" lang="en">{last.correction.said}</s></span>
            <span><small>{tt.better}:</small> <em dir="ltr" lang="en">{last.correction.better}</em></span>
            {last.correction.why && <span className="ts-why">{last.correction.why}</span>}
            {last.retry && <span className="ts-again" data-testid="tutor-say-again">{tt.sayAgain}</span>}
          </div>
        )}
        {(listening || view.partial) && <p className="ts-partial" dir="ltr" lang="en">{view.partial || "…"}</p>}
        {notice && <p className="tutor-notice" role="alert" data-testid={view.notice === "denied" ? "tutor-mic-denied" : view.notice && ["nothing", "network", "busy", "unsupported", "no-stt", "other", "interrupted"].includes(view.notice) ? "tutor-hear-problem" : "tutor-problem"}>{notice}<button className="link-btn" onClick={tutor.dismissNotice}>✕</button></p>}
      </section>

      {settings.showTranscript && active && (
        <section className="ts-transcript" aria-label={tt.transcript} data-testid="tutor-transcript">
          {active.history.map((t, i) => (
            <p key={i} className={`tt-${t.role}`}><b>{t.role === "barfi" ? tt.barfi : tt.you}</b><span dir="ltr" lang="en">{t.text}</span></p>
          ))}
          <div ref={transcriptEnd} />
        </section>
      )}

      {canType && (
        <form className="ts-type" onSubmit={submit}>
          <input data-testid="tutor-text" dir="ltr" lang="en" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={tt.typeHere} maxLength={600} disabled={!canAct} aria-label={tt.typeHere} autoFocus={typing} />
          <button data-testid="tutor-send" className="btn primary small" disabled={!canAct || !draft.trim()} aria-label={tt.send}><TIcon name="send" /></button>
        </form>
      )}

      <div className="ts-controls">
        <button data-testid="tutor-mute" className={`ts-btn ${settings.muted ? "on" : ""}`} onClick={tutor.toggleMute} aria-pressed={settings.muted} aria-label={settings.muted ? tt.unmute : tt.mute}>
          <TIcon name={settings.muted ? "muted" : "sound"} /><small>{settings.muted ? tt.unmute : tt.mute}</small></button>
        <button data-testid="tutor-replay" className="ts-btn" onClick={tutor.replay} disabled={!ready || !last} aria-label={tt.replay}><TIcon name="replay" /><small>{tt.replay}</small></button>
        <button data-testid={listening ? "tutor-stop" : "tutor-mic"} className={`ts-mic ${listening ? "live" : ""}`} onClick={mic} disabled={(!ready && !listening) || caps.stt === false}
          aria-label={listening ? tt.stop : tt.tapToTalk} aria-pressed={listening}>
          <TIcon name={listening ? "stop" : "mic"} />
        </button>
        <button className={`ts-btn ${canType ? "on" : ""}`} onClick={() => setTyping((x) => !x)} disabled={caps.stt === false} aria-pressed={canType} aria-label={tt.keyboard}>
          <TIcon name="keyboard" /><small>{tt.keyboard}</small></button>
        <button className={`ts-btn ${settings.showTranscript ? "on" : ""}`} onClick={() => tutor.setSettings({ showTranscript: !settings.showTranscript })} aria-pressed={settings.showTranscript} aria-label={tt.transcript}>
          <TIcon name="text" /><small>{tt.transcript}</small></button>
      </div>
      <p className="ts-mic-hint">{listening ? tt.stop : ready ? tt.tapToTalk : "\u00a0"}</p>

      <div className="ts-extras">
        <button data-testid="tutor-explain" className="btn ghost small" disabled={!canAct} onClick={() => tutor.explain("fa")}><TIcon name="globe" />{tt.explainFa}</button>
        <button className="btn ghost small" disabled={!canAct} onClick={() => tutor.explain("ps")}><TIcon name="globe" />{tt.explainPs}</button>
        <label className="ts-speed"><TIcon name="speed" /><span>{tt.speed}</span>
          <input type="range" min={0.7} max={1.2} step={0.05} value={settings.rate} onChange={(e) => tutor.setSettings({ rate: Number(e.target.value) })} aria-label={tt.speed} />
        </label>
        <label className="th-check"><input type="checkbox" checked={settings.handsFree} onChange={(e) => tutor.setSettings({ handsFree: e.target.checked })} /><span>{tt.handsFree}</span></label>
      </div>

      {confirmEnd && (
        <div className="ts-confirm" role="dialog" aria-modal="true" aria-label={tt.endConfirm}>
          <div className="card">
            <p>{tt.endConfirm}</p>
            <div className="ts-confirm-row">
              <button data-testid="tutor-end-confirm" className="btn primary" onClick={() => { setConfirmEnd(false); tutor.endEarly(); }}>{tt.endSession}</button>
              <button className="btn ghost" onClick={() => setConfirmEnd(false)}>{tt.back}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
