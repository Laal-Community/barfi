// Sub-courses (software engineering): each is a part of its own, shown on the home screen one at a time. The course
// sheet (CourseSheet) lists them as picture cards in place of a language course's topics: a tap opens one, a long press
// (or the context menu key) shows what is in it.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CourseOutline as Course } from "../content";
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
    hold: "روی هر زیردوره بزن تا بازش کنی؛ نگه دار تا ببینی چه چیزهایی در آن است.",
    chapters: (n: string) => `${n} فصل`, inside: "فصل‌ها", go: "رفتن به این زیردوره", here: "همین زیردوره باز است", needsTitle: "پیش‌نیاز",
  },
  ps: {
    label: "فرعي کورسونه", all: "ټول فرعي کورسونه", change: "فرعي کورسونه",
    needs: (list: string) => `د دې فرعي کورس د پیلولو لپاره، لومړی ${list} بشپړ کړه.`,
    needsShort: (list: string) => `له ${list} وروسته`,
    and: " او ", side: "هر فرعي کورس یوه خپلواکه برخه ده؛ پرانیستي فرعي کورسونه یو ځای پر مخ وړلای شې.",
    done: "بشپړ شو", open: "پرانیستی", lessons: (n: string) => `${n} درسونه`, close: "بندول", ide: "د Python د کوډ لیکلو چاپېریال",
    ideSub: "کوډ ولیکه، ویې چلوه او پایله همدلته وګوره.",
    hold: "پر هر فرعي کورس ووهه چې پرانیزې یې؛ ونیسه یې چې ووینې څه پکې دي.",
    chapters: (n: string) => `${n} فصلونه`, inside: "فصلونه", go: "دې فرعي کورس ته تګ", here: "همدا فرعي کورس پرانیستی دی", needsTitle: "مخکې اړتیا",
  },
};
export const trackText = (lang: string) => TRACK_TEXT[lang === "ps" ? "ps" : "fa"];
/** The names of the sub-courses a section needs, in quotes, joined for a sentence. */
export const needsList = (course: Course, si: number, lang: string) =>
  (course.sections[si].requires ?? []).map((r) => `«${course.sections[r].title}»`).join(trackText(lang).and);

/** Each sub-course's picture (components/art), by section id. */
export const TRACK_ART: Record<string, string> = {
  // English: its levels and the cursive handwriting sub-course
  abc: "courseAbc", "a0-words": "courseAbc", "a1-1": "courseEn", "a1-2": "courseEn", "a1-3": "courseEn", "a2-1": "courseEn", "a2-2": "courseEn",
  "b1-1": "courseEn", "b2-1": "courseEn", "c1-1": "courseEn", "c1-2": "courseEn", cursive: "trackCursive",
  intro: "trackIntro", web: "trackWeb", python: "trackPython", dsa: "trackDsa", algo: "trackAlgo", datasci: "trackDatasci", a11y: "trackA11y", seo: "trackSeo", git: "trackGit", sql: "trackSql", ai: "trackAi",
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

/** How long a press must last to show a sub-course's details instead of opening it (ms). */
export const HOLD_MS = 450;

/** Every sub-course as a card with its picture: open, finished, or locked with what it needs. A tap picks it; a long
 *  press, a right click or the context menu key opens its details. */
export function TrackGrid({ course, items, done, active, onPick }: Props) {
  const lang = useLang(), x = trackText(lang);
  const [info, setInfo] = useState<number | null>(null);
  const timer = useRef(0), held = useRef(false), from = useRef<[number, number] | null>(null);
  const cancel = () => { window.clearTimeout(timer.current); from.current = null; };
  const show = (si: number) => { cancel(); held.current = true; tier.selection(); setInfo(si); };
  return (
    <>
      <p className="track-hint">{x.side} {x.hold}</p>
      <div className="track-grid">
        {course.sections.map((sec, si) => {
          const st = stats(course, items, done, si);
          return (
            <button key={sec.id} type="button" data-state={st.state} className={`track-card ${si === active ? "active" : ""}`} style={{ "--i": si } as React.CSSProperties}
              aria-haspopup="dialog"
              onPointerDown={(e) => { held.current = false; from.current = [e.clientX, e.clientY]; window.clearTimeout(timer.current); timer.current = window.setTimeout(() => show(si), HOLD_MS); }}
              onPointerMove={(e) => { const f = from.current; if (f && Math.hypot(e.clientX - f[0], e.clientY - f[1]) > 10) cancel(); }}
              onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
              onContextMenu={(e) => { e.preventDefault(); if (info === null) show(si); }}
              onClick={() => { if (held.current) { held.current = false; return; } tier.selection(); onPick(si); }}>
              <span className="track-card-art"><Art name={artOf(sec.id)} />{st.state !== "open" && <span className="track-badge"><Icon name={st.state === "done" ? "check" : "lock"} /></span>}</span>
              <small className="track-level">{sec.level}</small>
              <strong>{sec.title}</strong>
              <span className="track-meta">{st.state === "locked" ? x.needsShort(needsList(course, si, lang)) : st.state === "done" ? x.done : `${x.lessons(fd(st.lessons))} · ${fd(Math.round(st.pct * 100))}٪`}</span>
              <span className="track-bar" aria-hidden="true"><i style={{ width: `${st.pct * 100}%` }} /></span>
            </button>
          );
        })}
      </div>
      {info !== null && createPortal(<TrackInfo course={course} items={items} done={done} active={active} si={info} onPick={(si) => { setInfo(null); onPick(si); }} onClose={() => setInfo(null)} />, document.body)}
    </>
  );
}

/** One sub-course's details: its picture, what it teaches, what it needs, and its chapters with progress. */
function TrackInfo({ course, items, done, active, si, onPick, onClose }: Props & { si: number; onClose(): void }) {
  const lang = useLang(), x = trackText(lang);
  const sec = course.sections[si];
  const st = stats(course, items, done, si);
  useBack(true, onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, [onClose]);
  return (
    <div className="sheet-backdrop track-info-backdrop" onClick={onClose}>
      <section className="sheet track-info" role="dialog" aria-modal="true" aria-label={sec.title} data-state={st.state} onClick={(e) => e.stopPropagation()}>
        <span className="sheet-grip" aria-hidden="true" />
        <button className="cs-close" onClick={onClose} aria-label={x.close}><Icon name="close" /></button>
        <div className="track-info-head">
          <span className="track-card-art"><Art name={artOf(sec.id)} />{st.state !== "open" && <span className="track-badge"><Icon name={st.state === "done" ? "check" : "lock"} /></span>}</span>
          <div>
            <small className="track-level">{sec.level} · {x.chapters(fd(sec.units.length))} · {x.lessons(fd(st.lessons))}</small>
            <h2>{sec.title}</h2>
            <span className="track-bar" aria-hidden="true"><i style={{ width: `${st.pct * 100}%` }} /></span>
            <small className="track-meta">{st.state === "done" ? x.done : `${fd(Math.round(st.pct * 100))}٪`}</small>
          </div>
        </div>
        <p className="track-info-desc">{sec.description}</p>
        {st.state === "locked" && <p className="track-info-needs"><Icon name="lock" />{x.needs(needsList(course, si, lang))}</p>}
        <h3>{x.inside}</h3>
        <ol className="track-info-units">
          {sec.units.map((u) => {
            const unit = course.units[u];
            const d = unit.lessons.filter((l) => done(l)).length;
            return <li key={unit.id} className={d === unit.lessons.length ? "done" : ""}><span>{unit.title}</span><small>{fd(d)}/{fd(unit.lessons.length)}</small></li>;
          })}
        </ol>
        <div className="cs-foot">
          <button className="btn primary" onClick={() => onPick(si)}>{si === active ? `${x.here} ✓` : x.go}</button>
        </div>
      </section>
    </div>
  );
}
