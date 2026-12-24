// The courses as icons and a sheet with one course's units, chapters and lesson counts. Software engineering lists
// its sub-courses there instead (TrackGrid): a tap opens one, a long press shows what is in it.
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useStore } from "../store";
import { useT, useLang, Art, Icon } from "./ui";
import { fd } from "../lib/text";
import { PICK_COURSES, getOutline, hasTracks } from "../content";
import { TrackGrid } from "./TrackPicker";
import { pathItems, doneChecker, currentItemId } from "../lib/path";
import { useTrack, setTrack } from "../lib/track";
import type { CourseId } from "../content/schema";
import { AnimatedBar } from "./motion";
import { useBack } from "../lib/back";

export function CoursePick({ className = "" }: { className?: string }) {
  const t = useT(), current = useStore((s) => s.course);
  const [open, setOpen] = useState<CourseId | null>(null);
  return (
    <>
      <div className={`course-pick ${className}`} role="group" aria-label={t.courseInfo}>
        {PICK_COURSES.map((k) => (
          <button key={k} className={`course-ic ${current === k ? "active" : ""}`} aria-pressed={current === k} title={t.courses[k][1]} aria-label={t.courses[k][1]} onClick={() => setOpen(current === k ? current : k)}>
            <Art name={t.courses[k][0]} />
          </button>
        ))}
      </div>
      {open && createPortal(<CourseSheet id={open} onPick={setOpen} onClose={() => setOpen(null)} />, document.body)}
    </>
  );
}

function CourseSheet({ id, onPick, onClose }: { id: CourseId; onPick(id: CourseId): void; onClose(): void }) {
  const t = useT(), lang = useLang(), s = useStore();
  const course = getOutline(id, lang);
  const done = new Set(s.completed);
  const lessonCount = course.units.reduce((n, u) => n + u.lessons.length, 0);
  const lessonsDone = course.units.reduce((n, u) => n + u.lessons.filter((l) => done.has(l)).length, 0);
  const tracks = hasTracks(course);
  const items = useMemo(() => (tracks ? pathItems(course) : []), [course, tracks]);
  const isDone = useMemo(() => doneChecker(items, s.completed), [items, s.completed]);
  const track = useTrack(id);
  const picked = tracks && track ? course.sections.findIndex((x) => x.id === track) : -1;
  const cur = tracks ? currentItemId(items, isDone) : null;
  const active = picked >= 0 ? picked : Math.max(0, items.find((it) => it.id === cur)?.section ?? 0);
  const pickTrack = (si: number) => { setTrack(id, course.sections[si].id); if (s.course !== id) s.setCourse(id); window.scrollTo({ top: 0 }); onClose(); };
  useBack(true, onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    document.body.classList.add("sheet-open");
    return () => { document.removeEventListener("keydown", key); document.body.classList.remove("sheet-open"); };
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet course-sheet" role="dialog" aria-modal="true" aria-label={t.courseInfo} onClick={(e) => e.stopPropagation()}>
        <span className="sheet-grip" aria-hidden="true" />
        <div className="cs-tabs">
          {PICK_COURSES.map((k) => (
            <button key={k} className={`course-ic big ${k === id ? "active" : ""}`} aria-pressed={k === id} aria-label={t.courses[k][1]} onClick={() => onPick(k)}><Art name={t.courses[k][0]} /></button>
          ))}
          <button className="cs-close" onClick={onClose} aria-label={t.close}><Icon name="close" /></button>
        </div>
        <header className="cs-head">
          <h2>{t.courses[id][1]}</h2>
          <p>{t.courses[id][2]}</p>
          <div className="cs-totals">{course.sections.length > 1 && <span>{t.sectionsN(fd(course.sections.length))}</span>}{course.hasGroups && <span>{t.unitsN(fd(course.groups.length))}</span>}<span>{t.chaptersN(fd(course.units.length))}</span><span>{t.lessonsN(fd(lessonCount))}</span></div>
          <AnimatedBar pct={lessonCount ? lessonsDone / lessonCount : 0} label={t.lessonsDoneOf(fd(lessonsDone), fd(lessonCount))} />
          <small>{t.lessonsDoneOf(fd(lessonsDone), fd(lessonCount))}</small>
        </header>
        {tracks ? <div className="cs-tracks"><TrackGrid course={course} items={items} done={isDone} active={s.course === id ? active : -1} onPick={pickTrack} /></div> : <div className="cs-groups">
          {course.sections.map((sec, si) => (<div key={sec.id} className="cs-section">
          {course.sections.length > 1 && <h3 className="cs-section-head"><span className="section-level">{sec.level}</span><span>{sec.requires ? sec.title : <>{t.sectionN(fd(si + 1))} · {sec.title}</>}</span></h3>}
          {sec.groups.map((gi) => {
            const g = course.groups[gi];
            const units = g.units.map((u) => course.units[u]);
            const n = units.reduce((a, u) => a + u.lessons.length, 0);
            return (
              <article key={g.id} className="cs-group">
                <div className="cs-group-head"><span className="cs-num">{fd(sec.requires ? sec.groups.indexOf(gi) + 1 : gi + 1)}</span><div><strong>{g.title}</strong><small>{t.chaptersN(fd(units.length))} · {t.lessonsN(fd(n))}</small></div></div>
                <p>{g.description}</p>
                <ul>{units.map((u) => {
                  const d = u.lessons.filter((l) => done.has(l)).length;
                  return <li key={u.id} className={d === u.lessons.length ? "done" : ""}><span>{u.title}</span><small>{fd(d)}/{fd(u.lessons.length)}</small></li>;
                })}</ul>
              </article>
            );
          })}
          </div>))}
        </div>}
        <div className="cs-foot">
          {s.course === id
            ? <button className="btn primary" onClick={onClose}>{t.currentCourse} ✓</button>
            : <button className="btn primary" onClick={() => { s.setCourse(id); window.scrollTo({ top: 0 }); onClose(); }}>{t.goToCourse}</button>}
        </div>
      </section>
    </div>
  );
}
