// Super Barfi tab: the voice tutor's home (level, privacy, start or resume, past sessions) and the session itself.
// Lazy-loaded with the tab (Shell.tsx), so none of this is in the main bundle.
import { useState } from "react";
import { useLang, useT, mascotImg, Art } from "../../components/ui";
import { Live3D } from "../../three/Live3D";
import { TUTOR } from "../../i18n/tutor";
import { fd } from "../../lib/text";
import { isNative } from "../../lib/platform";
import { useTutor } from "./useTutor";
import { TutorSession } from "./TutorSession";
import { TutorReview } from "./TutorReview";
import { TIcon } from "./icons";
import { LEVELS } from "../../../api/_lib/tutor/contract";
import type { Level } from "../types";
import "./tutor.css";

export default function SuperBarfi() {
  const lang = useLang();
  const tt = TUTOR[lang];
  const t = useT();
  const tutor = useTutor(lang);
  const { view } = tutor;

  if (view.phase === "review" || (view.phase === "ending" && !view.active)) return <TutorReview tutor={tutor} />;
  if (view.phase !== "idle" && view.phase !== "error") return <TutorSession tutor={tutor} />;
  return <TutorHome tutor={tutor} tt={tt} premium={t.premiumBadge} />;
}

function TutorHome({ tutor, tt, premium }: { tutor: ReturnType<typeof useTutor>; tt: (typeof TUTOR)["fa"]; premium: string }) {
  const { view } = tutor;
  const [level, setLevel] = useState<Level>(view.settings.level);
  const native = isNative();
  const problem = view.phase === "error" && view.notice && view.notice in tt.problems ? tt.problems[view.notice as keyof typeof tt.problems] : null;
  const unconfigured = view.caps.configured === false;
  return (
    <div className="tutor-home" data-testid="tutor-screen" data-phase={view.phase}>
      <header className="th-hero">
        <div className="th-stage">
          <Live3D who="barfi" mood="wave" frame="bust" confetti={false} className="th-barfi" still={<img src={mascotImg("wave")} alt="" className="th-still" />} />
        </div>
        <div className="th-hero-text">
          <span className="th-tag"><Art name="sparkles" className="art-lead" />{premium}</span>
          <h1>{tt.superTitle}</h1>
          <p>{tt.superSub}</p>
        </div>
      </header>

      <section className="card th-card" aria-labelledby="th-title">
        <div className="th-card-head">
          <span className="th-ic"><TIcon name="mic" /></span>
          <div><h2 id="th-title">{tt.tutorTitle}</h2><small>{tt.minutes5}</small></div>
        </div>
        <p className="th-pitch">{tt.tutorPitch}</p>
        <fieldset className="th-levels">
          <legend>{tt.levelQ}</legend>
          {LEVELS.map((l) => (
            <button key={l} type="button" data-testid={`tutor-level-${l}`} className={`th-level ${level === l ? "on" : ""}`} aria-pressed={level === l} onClick={() => setLevel(l)}>{tt.levels[l]}</button>
          ))}
        </fieldset>
        <label className="th-check">
          <input type="checkbox" checked={view.settings.keepTranscript} onChange={(e) => tutor.setSettings({ keepTranscript: e.target.checked })} />
          <span>{tt.keepTranscript}</span>
        </label>
        {problem && <p className="tutor-notice" role="alert" data-testid={view.notice === "offline" ? "tutor-offline" : view.notice === "unconfigured" ? "tutor-unconfigured" : "tutor-error"}>{problem}</p>}
        {unconfigured && !problem && <p className="tutor-notice" role="status" data-testid="tutor-unconfigured">{tt.problems.unconfigured}</p>}
        <button data-testid={view.phase === "error" ? "tutor-retry" : "tutor-start"} className="btn primary wide big-cta th-start" disabled={view.phase === "starting" || unconfigured} onClick={() => void tutor.start(level)}>
          <TIcon name="mic" />{view.phase === "error" ? tt.retry : tt.start}
        </button>
        <p className="th-privacy"><TIcon name="lock" />{tt.privacy} {native ? tt.privacyAndroid : tt.privacyWeb}</p>
        {view.caps.stt === false && <p className="th-privacy">{tt.noStt}</p>}
      </section>

      <section className="card th-history" aria-labelledby="th-hist">
        <h2 id="th-hist">{tt.history}</h2>
        {view.history.length === 0 ? <p className="muted">{tt.noHistory}</p> : (
          <ul>
            {view.history.slice(0, 6).map((r) => (
              <li key={r.sessionId}>
                <span className="th-h-date">{new Date(r.startedAt).toLocaleDateString(tt === TUTOR.ps ? "ps-AF" : "fa-AF", { month: "short", day: "numeric" })}</span>
                <span className="th-h-level">{tt.levels[r.level]}</span>
                <span className="th-h-words" dir="ltr">{r.review.vocab.slice(0, 3).map((v) => v.word).join(" · ")}</span>
                <strong className="th-h-score">{tt.scoreN(fd(r.review.score))}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="th-soon muted">{tt.teacherSoon}</p>
    </div>
  );
}
