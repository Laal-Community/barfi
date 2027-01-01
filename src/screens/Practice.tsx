// Practice hub: spaced-repetition review, hard questions, flashcards, quick practice, listening, speaking, and repeating lessons.
import { lazy, Suspense, useMemo, useState } from "react";
import { useStore } from "../store";
import { Loading, useCourse, useT, Art } from "../components/ui";
import { CountUp } from "../components/motion";
import { practiceCounts, PRACTICE_MODES, type PracticeMode } from "../lib/practice";
import { canRecognize, canSpeak } from "../lib/speech";
import { pathItems } from "../lib/path";
import { fd, today } from "../lib/text";
import { PRACTICE_SESSIONS_PER_DAY } from "../lib/rewards";
import { groupOf, isLanguageCourse, type Course } from "../content";
import { Barfi } from "../mascot";
import { PRON_TEXT } from "../lib/pronunciation";
import { GoetheList } from "../components/Goethe";
import { goetheExam, goetheItems, goetheLevels, hasPracticeExams } from "../lib/goethe";
import { useHasPerks } from "../lib/superPlan";
import { useSuperText } from "../i18n/superPlan";
import { SuperChip } from "../components/SuperLock";
import "./pronunciation.css";

const Pronunciation = lazy(() => import("./Pronunciation"));

export default function Practice({ onPractice, onStart }: { onPractice(m: PracticeMode): void; onStart(id: string): void }) {
  const { course, failed, retry } = useCourse();
  if (!course) return <Loading failed={failed} onRetry={retry} />;
  return <Hub course={course} onPractice={onPractice} onStart={onStart} />;
}

function Hub({ course, onPractice, onStart }: { course: Course; onPractice(m: PracticeMode): void; onStart(id: string): void }) {
  const t = useT(), s = useStore();
  const sup = useHasPerks(); // Super and Barfi Plus
  const st = useSuperText();
  const [pron, setPron] = useState(false);
  const opts = { speech: canSpeak(), speaking: canRecognize() };
  const counts = useMemo(() => practiceCounts(course, s, today(), opts), [course, s.completed, s.srs, s.mistakes]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = pathItems(course).filter((it) => it.kind === "lesson" && s.completed.includes(it.id));
  const why = (m: PracticeMode) => {
    if ((m === "listening" || m === "speaking") && !course.speech) return t.languageOnly;
    if (m === "speaking" && !opts.speaking) return t.speakingUnsupported;
    if ((m === "mistakes" || m === "hard") && done.length) return t.nothingDue;
    return t.needLessons;
  };
  // Practice exams: Goethe-style for German, TYS-style for Turkish (lib/goethe).
  const exams = hasPracticeExams(course);
  const levels = useMemo(() => (exams ? goetheLevels(course) : []), [course, exams]);
  // How many items each level's exam asks (the same for every attempt; only which items changes).
  const goetheCounts = useMemo(() => Object.fromEntries(levels.map((l) => [l, goetheItems(goetheExam(course, l, { speech: opts.speech, rand: () => 0.5 }))])), [course, levels]); // eslint-disable-line react-hooks/exhaustive-deps
  if (pron) return <Suspense fallback={<Loading />}><Pronunciation onBack={() => setPron(false)} /></Suspense>;
  const px = PRON_TEXT[s.language ?? "fa"];
  return (
    <>
      <div className="page-hero"><Barfi state="think" /><div><h1 className="page-title">{t.practiceTitle} · {t.courses[course.id][1]}</h1><p className="page-sub">{t.practiceSub}</p></div></div>
      {isLanguageCourse(course.id) && (s.wordsLearned ?? 0) > 0 && <p className="hint-line"><Art name="letters" className="art-lead" />{t.learnedWords(fd(s.wordsLearned))}</p>}
      {course.id === "en" && (
        <button type="button" className="card pron-entry" onClick={() => { setPron(true); window.scrollTo({ top: 0 }); }}>
          <span className="pron-entry-ic" aria-hidden="true"><Art name="speaker" /></span>
          <span><strong>{px.title}</strong><small>{px.cardSub}</small></span>
        </button>
      )}
      <div className="practice-grid">
        {/* Listening and speaking are for language courses only: other courses (e.g. software engineering) don't show them. */}
        {PRACTICE_MODES.filter((m) => course.speech || (m !== "listening" && m !== "speaking")).map((m, i) => {
          const n = counts[m], [emoji, name, sub] = t.modes[m];
          // Mistakes practice is for Barfi Super and Barfi Plus (lib/superPerks.ts): the free plan sees it grey with a Super
          // chip and "Super and Plus only"; a tap opens the lock sheet (App's startPractice).
          const locked = m === "mistakes" && !sup;
          return (
            <button key={m} className={`card practice-card mode-${m} ${locked ? "super-locked" : ""}`} disabled={n === 0 && !locked} onClick={() => onPractice(m)} style={{ "--d": `${i * 50}ms` } as React.CSSProperties} data-testid={`practice-${m}`}>
              <span className="pc-emoji" aria-hidden="true"><Art name={emoji} /></span>
              <span className="pc-text"><strong>{name}</strong><small>{locked ? st.perksOnly : n ? sub : why(m)}</small></span>
              {locked ? <SuperChip /> : n > 0 && (m === "mistakes" || m === "hard") && <span className="pc-count"><CountUp value={n} /></span>}
            </button>
          );
        })}
      </div>
      <p className="hint-line"><Art name="bolt" className="art-lead" />{t.practiceXpNote} ({fd(Math.min(PRACTICE_SESSIONS_PER_DAY, s.daily?.date === today() ? s.daily.practice : 0))}/{fd(PRACTICE_SESSIONS_PER_DAY)})</p>
      {exams && <GoetheList levels={levels} completed={s.completed} counts={goetheCounts} onStart={onStart} course={course.id} />}
      <h2 className="section-title"><Art name={t.modes.repeat[0]} className="art-lead" />{t.modes.repeat[1]}</h2>
      {done.length === 0 ? <p className="page-sub">{t.needLessons}</p> : (
        <div className="card repeat-list">
          {done.slice().reverse().slice(0, 12).map((it) => (
            <button key={it.id} className="cp-row" onClick={() => onStart(it.id)}>
              <span className="cp-emoji" aria-hidden="true"><Art name={course.lessons[it.id]?.concept[0]?.emoji ?? "book"} /></span>
              <span className="cp-main"><strong>{course.lessons[it.id]?.title}</strong><small>{t.unit} {fd(groupOf(course, it.unit) + 1)} · {course.units[it.unit].title}</small></span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
