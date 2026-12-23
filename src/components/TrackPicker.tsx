// Sub-courses (software engineering): each is a part of its own, shown on the home screen one at a time. A header card
// names the sub-course open now with its picture and progress; its button opens a sheet with every sub-course.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Course } from "../content";
import type { PathItem } from "../lib/path";
import { sectionComplete, sectionUnlocked } from "../lib/path";
import { Art, Icon, useLang } from "./ui";
import { fd } from "../lib/text";
import { tier } from "../lib/haptics";
import { useBack } from "../lib/back";
import "../tracks.css";

export const TRACK_TEXT = {
  fa: {
    label: "زیردوره‌ها", all: "همهٔ زیردوره‌ها", change: "زیردوره‌ها",
    needs: (list: string) => `برای شروع این زیردوره، اول ${list} را تمام کن.`,
    needsShort: (list: string) => `بعد از ${list}`,
    and: " و ", side: "هر زیردوره بخشی مستقل است؛ زیردوره‌های باز را می‌توانی هم‌زمان پیش ببری.",
    done: "تمام شد", open: "باز", lessons: (n: string) => `${n} درس`, close: "بستن", ide: "محیط کدنویسی Python",
    ideSub: "کد بنویس، اجرا کن و خروجی را همین‌جا ببین.",
  },
  ps: {
    label: "فرعي کورسونه", all: "ټول فرعي کورسونه", change: "فرعي کورسونه",
    needs: (list: string) => `د دې فرعي کورس د پیلولو لپاره، لومړی ${list} بشپړ کړه.`,
    needsShort: (list: string) => `له ${list} وروسته`,
    and: " او ", side: "هر فرعي کورس یوه خپلواکه برخه ده؛ پرانیستي فرعي کورسونه یو ځای پر مخ وړلای شې.",
    done: "بشپړ شو", open: "پرانیستی", lessons: (n: string) => `${n} درسونه`, close: "بندول", ide: "د Python د کوډ لیکلو چاپېریال",
    ideSub: "کوډ ولیکه، ویې چلوه او پایله همدلته وګوره.",
  },
};
export const trackText = (lang: string) => TRACK_TEXT[lang === "ps" ? "ps" : "fa"];
/** The names of the sub-courses a section needs, in quotes, joined for a sentence. */
export const needsList = (course: Course, si: number, lang: string) =>
  (course.sections[si].requires ?? []).map((r) => `«${course.sections[r].title}»`).join(trackText(lang).and);

/** Each sub-course's picture (components/art), by section id. */
export const TRACK_ART: Record<string, string> = {
  intro: "trackIntro", web: "trackWeb", python: "trackPython", dsa: "trackDsa", algo: "trackAlgo", datasci: "trackDatasci", a11y: "trackA11y",
};
const artOf = (id: string) => TRACK_ART[id] ?? "courseCode";

interface Props { course: Course; items: PathItem[]; done: (id: string) => boolean; active: number; onPick(si: number): void }

function stats(course: Course, items: PathItem[], done: (id: string) => boolean, si: number) {
  const its = items.filter((it) => it.section === si);
  const n = its.filter((it) => done(it.id)).length;
  const complete = sectionComplete(items, si, done);
  const open = sectionUnlocked(items, si, done);
  const lessons = course.sections[si].units.reduce((a, u) => a + course.units[u].lessons.length, 0);
  return { pct: its.length ? n / its.length : 0, state: complete ? "done" : open ? "open" : "locked", lessons } as const;
}

/** The sub-course open now: its picture, name, progress, and the button to every sub-course. */
export function TrackHeader(p: Props) {
  const lang = useLang(), x = trackText(lang);
  const [sheet, setSheet] = useState(false);
  const sec = p.course.sections[p.active];
  const st = stats(p.course, p.items, p.done, p.active);
  return (
    <>
      <header className="track-head" data-state={st.state} key={sec.id}>
        <Art name={artOf(sec.id)} className="track-head-art" />
        <div className="track-head-body">
          <small>{sec.level} · {x.lessons(fd(st.lessons))}</small>
          <h2>{sec.title}</h2>
          <span className="track-bar" aria-hidden="true"><i style={{ width: `${st.pct * 100}%` }} /></span>
          <small className="track-pct">{st.state === "done" ? x.done : `${fd(Math.round(st.pct * 100))}٪`}</small>
        </div>
        <button type="button" className="btn small track-switch" onClick={() => { tier.selection(); setSheet(true); }}>
          <Icon name="cards" />{x.change}
        </button>
      </header>
      {sheet && createPortal(<TrackSheet {...p} onPick={(si) => { p.onPick(si); setSheet(false); }} onClose={() => setSheet(false)} />, document.body)}
    </>
  );
}

/** Every sub-course as a card with its picture: open, finished, or locked with what it needs. */
function TrackSheet({ course, items, done, active, onPick, onClose }: Props & { onClose(): void }) {
  const lang = useLang(), x = trackText(lang);
  useBack(true, onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    document.body.classList.add("sheet-open");
    return () => { document.removeEventListener("keydown", key); document.body.classList.remove("sheet-open"); };
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet track-sheet" role="dialog" aria-modal="true" aria-label={x.all} onClick={(e) => e.stopPropagation()}>
        <span className="sheet-grip" aria-hidden="true" />
        <div className="track-sheet-head"><h2>{x.all}</h2><button className="cs-close" onClick={onClose} aria-label={x.close}><Icon name="close" /></button></div>
        <p className="track-hint">{x.side}</p>
        <div className="track-grid">
          {course.sections.map((sec, si) => {
            const st = stats(course, items, done, si);
            return (
              <button key={sec.id} type="button" data-state={st.state} className={`track-card ${si === active ? "active" : ""}`} style={{ "--i": si } as React.CSSProperties}
                onClick={() => { tier.selection(); onPick(si); }}>
                <span className="track-card-art"><Art name={artOf(sec.id)} />{st.state !== "open" && <span className="track-badge"><Icon name={st.state === "done" ? "check" : "lock"} /></span>}</span>
                <small className="track-level">{sec.level}</small>
                <strong>{sec.title}</strong>
                <span className="track-desc">{sec.description}</span>
                <span className="track-meta">{st.state === "locked" ? x.needsShort(needsList(course, si, lang)) : st.state === "done" ? x.done : `${x.lessons(fd(st.lessons))} · ${fd(Math.round(st.pct * 100))}٪`}</span>
                <span className="track-bar" aria-hidden="true"><i style={{ width: `${st.pct * 100}%` }} /></span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
