// The parts of a Goethe practice exam on screen (lib/goethe): the title card of each part (the first one also says
// how the exam works, its pass mark and that it is practice, not the official exam), the clock in the session's
// header, and the list of exams in the practice hub of the German course (Goethe) and the Turkish course (TYS-style).
// The words come from useDe, which follows the course (i18n/german, i18n/turkish).
import { useEffect, useRef, useState } from "react";
import { useDe } from "../i18n/german";
import { fd } from "../lib/text";
import { Art } from "./ui";
import { GOETHE_MINUTES, GOETHE_PASS_PERCENT, practiceExamId, type GoetheLevel } from "../lib/goethe";
import type { Step } from "../exercises/common";
import { useStore } from "../store";
import "../german.css";

export function GoethePartCard({ step, level }: { step: Extract<Step, { kind: "part" }>; level: string }) {
  const d = useDe();
  const course = useStore((s) => s.course);
  const [de, local] = d.parts[step.part];
  return (
    <div className="goethe-part" data-testid="goethe-part">
      <p className="kicker">{d.goetheLevel(level)} · {d.partOf(fd(step.index), fd(step.count))}</p>
      <span className="goethe-part-name" lang={course === "tr" ? "tr" : "de"}>{de}</span>
      <strong>{local}</strong>
      {step.index === 1 && <>
        <p>{d.goetheIntro(level)}</p>
        <p>{d.goethePassMark(fd(GOETHE_PASS_PERCENT))}</p>
        <p className="goethe-note">{d.goetheNotOfficial}</p>
      </>}
    </div>
  );
}

/** "mm:ss" for a number of milliseconds (never below zero). */
export const clockText = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function GoetheTimer({ deadline, onExpire }: { deadline: number; onExpire(): void }) {
  const d = useDe();
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef(false), expire = useRef(onExpire);
  expire.current = onExpire;
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = deadline - now;
  useEffect(() => { if (left <= 0 && !fired.current) { fired.current = true; expire.current(); } }, [left]);
  return <span className={`exam-timer${left < 60_000 ? " low" : ""}`} role="timer" aria-label={d.timeLeft} data-testid="goethe-timer">{fd(clockText(left))}</span>;
}

/** The practice hub's list: one practice exam per level, with its time, and a tick once passed. */
export function GoetheList({ levels, completed, counts, onStart, course = "de" }: {
  levels: readonly GoetheLevel[]; completed: readonly string[]; counts: Partial<Record<GoetheLevel, number>>; onStart(id: string): void;
  /** The course whose exams these are ("de" Goethe, "tr" TYS-style): it gives their ids. */
  course?: string;
}) {
  const d = useDe();
  if (!levels.length) return null;
  return (
    <section className="goethe" data-testid="goethe-list">
      <h2 className="section-title"><Art name="gradcap" className="art-lead" />{d.goetheTitle}</h2>
      <p className="page-sub">{d.goetheSub}</p>
      <div className="card goethe-list">
        {levels.map((l) => (
          <button key={l} className="cp-row goethe-row" onClick={() => onStart(practiceExamId(l, course))}>
            <span className="goethe-level">{l}</span>
            <span className="cp-main"><strong>{d.goetheLevel(l)}</strong>
              <small>{d.goetheMeta(fd(counts[l] ?? 0), fd(GOETHE_MINUTES[l]))} · {d.goetheRecommended(l)}</small></span>
            {completed.includes(practiceExamId(l, course)) && <span className="goethe-done">✓ {d.goethePassed}</span>}
          </button>
        ))}
      </div>
      <p className="goethe-note">{d.goetheNotOfficial}</p>
    </section>
  );
}
