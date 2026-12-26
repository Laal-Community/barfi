// End of session: a summary screen inside the tab (not a full-screen celebration takeover): score, what went well,
// mistakes with corrections, new words, pronunciation notes, a summary and what to practise next.
import { useLang } from "../../components/ui";
import { TUTOR } from "../../i18n/tutor";
import { fd } from "../../lib/text";
import { say } from "../../lib/speech";
import { TutorAvatar } from "./TutorAvatar";
import { TIcon } from "./icons";
import type { useTutor } from "./useTutor";
import { useSuperText } from "../../i18n/superPlan";

export function TutorReview({ tutor }: { tutor: ReturnType<typeof useTutor> }) {
  const tt = TUTOR[useLang()];
  const st = useSuperText();
  const { view } = tutor;
  // the call reached its plan's length (2 minutes free, 5 Super): a friendly goodbye, never an error
  const bye = view.endReason === "time" ? <p className="tr-bye" role="status" data-testid="tutor-goodbye">{st.goodbye}</p> : null;
  const r = view.result;
  if (!r) {
    return (
      <div className="tutor-review tr-writing" data-testid="tutor-screen" data-phase={view.phase}>
        <div className="tr-stage"><TutorAvatar phase="ending" mood="happy" lipsync={view.lipsync} /></div>
        <p className="ts-dots" aria-hidden="true"><i /><i /><i /></p>
        {bye}
        <p role="status">{tt.reviewWriting}</p>
      </div>
    );
  }
  const rv = r.review;
  const local = !rv.summary;
  const C = 2 * Math.PI * 34;
  return (
    <div className="tutor-review" data-testid="tutor-screen" data-phase={view.phase}>
      <header className="tr-head" data-testid="tutor-review">
        <div className="tr-stage"><TutorAvatar phase="review" mood="happy" lipsync={view.lipsync} /></div>
        <div>
          <h1>{tt.reviewTitle}</h1>
          {bye}
          {r.status === "ended_early" && <p className="muted">{tt.endedEarly}</p>}
          {r.status === "interrupted" && <p className="muted">{tt.endedInterrupted}</p>}
        </div>
        <svg className="tr-score" viewBox="0 0 80 80" role="img" aria-label={`${tt.score} ${fd(rv.score)}`}>
          <circle cx="40" cy="40" r="34" className="tr-ring-bg" />
          <circle cx="40" cy="40" r="34" className="tr-ring" strokeDasharray={C} strokeDashoffset={C * (1 - rv.score / 100)} transform="rotate(-90 40 40)" />
          <text x="40" y="46" textAnchor="middle">{fd(rv.score)}</text>
        </svg>
      </header>

      {local ? <p className="tutor-notice">{tt.localReview}</p> : <section className="card tr-sec"><h2>{tt.summary}</h2><p>{rv.summary}</p></section>}

      {rv.wentWell.length > 0 && (
        <section className="card tr-sec tr-good"><h2>{tt.wentWell}</h2><ul>{rv.wentWell.map((w, i) => <li key={i}>{w}</li>)}</ul></section>
      )}

      <section className="card tr-sec"><h2>{tt.mistakes}</h2>
        {rv.corrections.length === 0 ? <p className="muted">{tt.noMistakes}</p> : (
          <ul className="tr-corr">{rv.corrections.map((c, i) => (
            <li key={i}><s dir="ltr" lang="en">{c.said}</s><span className="tr-arrow" aria-hidden="true">←</span><em dir="ltr" lang="en">{c.better}</em>{c.why && <small>{c.why}</small>}</li>
          ))}</ul>
        )}
      </section>

      {rv.vocab.length > 0 && (
        <section className="card tr-sec"><h2>{tt.newWords}</h2>
          <ul className="tr-vocab">{rv.vocab.map((v, i) => (
            <li key={i}><button className="tr-say" onClick={() => say(v.word, "en-US")} aria-label={v.word}><TIcon name="sound" /></button>
              <b dir="ltr" lang="en">{v.word}</b><span>{v.meaning}</span>{v.example && <small dir="ltr" lang="en">{v.example}</small>}</li>
          ))}</ul>
        </section>
      )}

      {rv.pronunciation.length > 0 && (
        <section className="card tr-sec"><h2>{tt.pronunciation}</h2>
          <ul className="tr-pron">{rv.pronunciation.map((p, i) => <li key={i}><b dir="ltr" lang="en">{p.word}</b><span>{p.tip}</span></li>)}</ul>
          <small className="muted">{tt.pronNote}</small>
        </section>
      )}

      {(rv.nextPractice || rv.suggestedLevel) && (
        <section className="card tr-sec tr-next"><h2>{tt.nextPractice}</h2>{rv.nextPractice && <p>{rv.nextPractice}</p>}<small>{tt.suggestedLevel(tt.levels[rv.suggestedLevel])}</small></section>
      )}

      <div className="tr-actions">
        <button className="btn primary wide" onClick={() => { tutor.reset(); void tutor.start(rv.suggestedLevel); }}>{tt.newSession}</button>
        <button className="btn ghost wide" onClick={tutor.reset}>{tt.done}</button>
      </div>
    </div>
  );
}
