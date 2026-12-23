import type { Course } from "../content";
import type { PathItem } from "../lib/path";
import { sectionComplete, sectionUnlocked } from "../lib/path";
import { Icon, useLang } from "./ui";
import { fd } from "../lib/text";
import { tier } from "../lib/haptics";
import "../tracks.css";

export const TRACK_TEXT = {
  fa: {
    label: "زیردوره‌ها",
    needs: (list: string) => `برای شروع این زیردوره، اول ${list} را تمام کن.`,
    needsShort: (list: string) => `بعد از ${list}`,
    and: " و ",
    side: "زیردوره‌های باز را می‌توانی هم‌زمان پیش ببری.",
    done: "تمام شد",
    open: "باز",
  },
  ps: {
    label: "فرعي کورسونه",
    needs: (list: string) => `د دې فرعي کورس د پیلولو لپاره، لومړی ${list} بشپړ کړه.`,
    needsShort: (list: string) => `له ${list} وروسته`,
    and: " او ",
    side: "پرانیستي فرعي کورسونه یو ځای پر مخ وړلای شې.",
    done: "بشپړ شو",
    open: "پرانیستی",
  },
};
export const trackText = (lang: string) => TRACK_TEXT[lang === "ps" ? "ps" : "fa"];
/** The names of the sub-courses a section needs, in quotes, joined for a sentence. */
export const needsList = (course: Course, si: number, lang: string) =>
  (course.sections[si].requires ?? []).map((r) => `«${course.sections[r].title}»`).join(trackText(lang).and);

const ICONS = ["star", "cards", "bolt", "target", "trophy"] as const;

/** The sub-courses as a row of cards: progress, open or locked (with what it needs), and which one is shown. */
export function TrackPicker({ course, items, done, active, onPick }: {
  course: Course; items: PathItem[]; done: (id: string) => boolean; active: number; onPick(si: number): void;
}) {
  const lang = useLang(), x = trackText(lang);
  return (
    <nav className="track-picker" aria-label={x.label}>
      <div className="track-row" role="tablist">
        {course.sections.map((sec, si) => {
          const its = items.filter((it) => it.section === si);
          const n = its.filter((it) => done(it.id)).length;
          const open = sectionUnlocked(items, si, done);
          const complete = sectionComplete(items, si, done);
          const state = complete ? "done" : open ? "open" : "locked";
          return (
            <button key={sec.id} type="button" role="tab" aria-selected={si === active} data-state={state}
              className={`track-card ${si === active ? "active" : ""}`} style={{ "--i": si } as React.CSSProperties}
              onClick={() => { if (si !== active) { tier.selection(); onPick(si); } }}>
              <span className="track-ic"><Icon name={state === "locked" ? "lock" : state === "done" ? "check" : ICONS[si % ICONS.length]} /></span>
              <small className="track-level">{sec.level}</small>
              <strong>{sec.title}</strong>
              <span className="track-meta">{state === "locked" ? x.needsShort(needsList(course, si, lang)) : state === "done" ? x.done : `${fd(Math.round((n / Math.max(1, its.length)) * 100))}٪`}</span>
              <span className="track-bar" aria-hidden="true"><i style={{ width: `${(n / Math.max(1, its.length)) * 100}%` }} /></span>
            </button>
          );
        })}
      </div>
      <p className="track-hint">{x.side}</p>
    </nav>
  );
}
