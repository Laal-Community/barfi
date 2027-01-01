// The admin page's Content tab: read every course without taking it. Pick a course and a language, open a sub-course
// (section) and a chapter, and read each lesson whole: its lead, concepts, explanations and examples, and every question
// with its right answer marked, plus the chapter's review, exam and extra sentences and reading. Nothing here touches
// the admin's own progress. A search box finds lessons by title across the course.
import { useEffect, useMemo, useState } from "react";
import { useStore } from "../../store";
import { COURSE_IDS, getOutline, loadCourse, type Course } from "../../content";
import type { CourseId, Lang, Lesson, Question, UnitFile, UnitMoreText } from "../../content/schema";
import { fd } from "../../lib/text";
import { Pick, Seg } from "./controls";
import { clearNotes, exportNotes, readNotes, useNotesCount, useReview } from "../../lib/review";

type UiLang = "fa" | "ps" | "en";
const TEXT = {
  fa: {
    tab: "محتوا", course: "دوره", lang: "زبان محتوا", search: "جست‌وجوی درس…", loading: "در حال بارگذاری…", failed: "بارگذاری نشد.",
    lessons: (n: string) => `${n} درس`, chapters: (n: string) => `${n} فصل`, open: "باز", locked: (r: string) => `بعد از: ${r}`,
    concepts: "مفهوم‌ها", challenge: "چالش", practice: "تمرین‌ها", review: "مرور فصل", exam: "امتحان فصل", order: "ترتیب",
    sentences: "جمله‌ها (درست و غلط)", reading: "متن خواندنی", back: "‹ فهرست", prev: "‹ قبلی", next: "بعدی ›",
    right: "درست", wrong: "نادرست", accepted: "جواب‌های پذیرفته:", letter: "حرف", noMatch: "درسی پیدا نشد.", extras: "مرور، امتحان و تمرین‌های فصل",
    hint: "فقط برای خواندن است؛ پیشرفت تو تغییر نمی‌کند.",
    reviewStart: "▶ بازبینی در درس (بدون انرژی)", reviewLang: "برای بازبینی، زبان اپ باید همین زبان محتوا باشد.",
    reviewCourse: "دورهٔ فعلی‌ات به این دوره عوض می‌شود.", notes: (n: string) => `فهرست مشکل‌ها: ${n} مورد`,
    share: "فرستادن فایل", clear: "پاک کردن فهرست", confirmClear: "همهٔ یادداشت‌های بازبینی پاک شود؟", shared: "فایل آماده شد.", noNotes: "هنوز مشکلی ثبت نشده. یک درس را باز کن و «▶ بازبینی» را بزن.",
  },
  ps: {
    tab: "منځپانګه", course: "کورس", lang: "د منځپانګې ژبه", search: "د درس لټون…", loading: "پورته کېږي…", failed: "پورته نه شو.",
    lessons: (n: string) => `${n} درسونه`, chapters: (n: string) => `${n} څپرکي`, open: "خلاص", locked: (r: string) => `وروسته له: ${r}`,
    concepts: "مفهومونه", challenge: "ننګونه", practice: "تمرینونه", review: "د څپرکي بیاکتنه", exam: "د څپرکي ازموینه", order: "ترتیب",
    sentences: "جملې (سمې او غلطې)", reading: "د لوستلو متن", back: "‹ لړلیک", prev: "‹ مخکینی", next: "بل ›",
    right: "سم", wrong: "ناسم", accepted: "منل شوي ځوابونه:", letter: "توری", noMatch: "درس ونه موندل شو.", extras: "د څپرکي بیاکتنه، ازموینه او تمرینونه",
    hint: "یوازې د لوستلو لپاره دی؛ ستا پرمختګ نه بدلېږي.",
    reviewStart: "▶ په درس کې بیاکتنه (له انرژۍ پرته)", reviewLang: "د بیاکتنې لپاره باید د اپ ژبه همدا د منځپانګې ژبه وي.",
    reviewCourse: "اوسنی کورس دې په دې کورس بدلېږي.", notes: (n: string) => `د ستونزو لړلیک: ${n}`,
    share: "فایل ولېږه", clear: "لړلیک پاک کړه", confirmClear: "د بیاکتنې ټول یادښتونه پاک شي؟", shared: "فایل چمتو شو.", noNotes: "تر اوسه ستونزه نه ده ثبت شوې. یو درس پرانیزه او «▶ بیاکتنه» ووهه.",
  },
  en: {
    tab: "Content", course: "Course", lang: "Content language", search: "Search lessons…", loading: "Loading…", failed: "Could not load.",
    lessons: (n: string) => `${n} lessons`, chapters: (n: string) => `${n} chapters`, open: "open", locked: (r: string) => `after: ${r}`,
    concepts: "Concepts", challenge: "Challenge", practice: "Practice", review: "Chapter review", exam: "Chapter exam", order: "Order",
    sentences: "Sentences (right and wrong)", reading: "Reading", back: "‹ List", prev: "‹ Previous", next: "Next ›",
    right: "True", wrong: "False", accepted: "Accepted answers:", letter: "Letter", noMatch: "No lesson found.", extras: "Chapter review, exam and extras",
    hint: "Read only: your own progress does not change.",
    reviewStart: "▶ Review in the lesson (no energy)", reviewLang: "To review, the app language must match the content language.",
    reviewCourse: "Your current course switches to this one.", notes: (n: string) => `Problem list: ${n}`,
    share: "Send the file", clear: "Clear the list", confirmClear: "Clear every review note?", shared: "The file is ready.", noNotes: "No problems noted yet. Open a lesson and tap “▶ Review”.",
  },
};
export const contentTabLabel = (lang: string) => TEXT[(lang in TEXT ? lang : "fa") as UiLang].tab;

/** A question with its right answer marked. */
function QuestionView({ q, n, tx }: { q: Question; n: number; tx: (typeof TEXT)["fa"] }) {
  return (
    <li className="adm-cq">
      <p className="adm-cq-prompt" dir="auto"><b>{fd(n)}.</b> {q.prompt}</p>
      {q.passage && <div className="adm-cq-passage" dir="auto">{q.passage.map((p, i) => <p key={i}>{p}</p>)}</div>}
      {q.quote && <p className="adm-cq-quote" dir="auto">{q.quote}</p>}
      {q.type === "mcq" && <ol className="adm-cq-opts">{q.options.map((o, i) => <li key={i} dir="auto" className={i === q.answer ? "ok" : ""}>{i === q.answer ? "✓ " : ""}{o}</li>)}</ol>}
      {q.type === "tf" && <p className="adm-cq-ans ok">✓ {q.answer ? tx.right : tx.wrong}</p>}
      {q.type === "fill" && <p className="adm-cq-ans ok" dir="auto">✓ {tx.accepted} {q.answer.join(" · ")}</p>}
      {q.type === "trace" && <p className="adm-cq-ans">{tx.letter}: <b dir="ltr">{q.letter}</b></p>}
    </li>
  );
}

function LessonView({ lesson, id, tx }: { lesson: Lesson; id: string; tx: (typeof TEXT)["fa"] }) {
  return (
    <article className="adm-card adm-lesson">
      <header><h3 dir="auto">{lesson.title}</h3><small dir="ltr">{id} · {lesson.duration}</small></header>
      <p className="adm-lead" dir="auto">{lesson.lead}</p>
      {lesson.concept.length > 0 && <>
        <h4>{tx.concepts}</h4>
        <ul className="adm-concepts">{lesson.concept.map((c, i) => <li key={i}><span aria-hidden="true">{c.emoji}</span><b dir="auto">{c.term}</b><span dir="auto">{c.meaning}</span></li>)}</ul>
      </>}
      {lesson.sections.map((s, i) => (
        <section key={i} className="adm-lsec">
          <h4 dir="auto">{s.title}</h4>
          <p dir="auto">{s.text}</p>
          {s.exampleTitle && <small dir="auto">{s.exampleTitle}</small>}
          {s.steps && <pre dir="ltr">{s.steps.join("\n")}</pre>}
          {s.phrases && <ul className="adm-phrases">{s.phrases.map((p, j) => <li key={j}><b dir="auto">{p.text}</b> <span dir="auto">{p.meaning}</span></li>)}</ul>}
          {s.letter && <p dir="ltr"><b>{s.letter.upper} {s.letter.lower}</b> {s.letter.emoji} {s.letter.word}</p>}
        </section>
      ))}
      {lesson.challenge && <><h4>{tx.challenge}</h4><ol className="adm-qs"><QuestionView q={lesson.challenge} n={1} tx={tx} /></ol></>}
      {lesson.practice.length > 0 && <><h4>{tx.practice}</h4><ol className="adm-qs">{lesson.practice.map((q, i) => <QuestionView key={i} q={q} n={i + 1} tx={tx} />)}</ol></>}
    </article>
  );
}

function ChapterExtras({ file, more, tx }: { file?: UnitFile; more?: UnitMoreText; tx: (typeof TEXT)["fa"] }) {
  if (!file && !more) return null;
  return (
    <details className="adm-extras">
      <summary>{tx.extras}</summary>
      {file && <>
        <h4>{tx.review}: <span dir="auto">{file.review.title}</span></h4>
        <p dir="auto">{file.review.intro}</p>
        <ul className="adm-phrases">{file.review.pairs.map(([a, b], i) => <li key={i}><b dir="auto">{a}</b> <span dir="auto">{b}</span></li>)}</ul>
        <p dir="auto"><b>{tx.order}:</b> {file.review.orderTitle}</p>
        <ol>{file.review.order.map((o, i) => <li key={i} dir="auto">{o}</li>)}</ol>
        <h4>{tx.exam}</h4>
        <ol className="adm-qs">{file.exam.map((q, i) => <QuestionView key={i} q={q} n={i + 1} tx={tx} />)}</ol>
      </>}
      {more?.sentences && <>
        <h4>{tx.sentences}</h4>
        <ul className="adm-sents">{more.sentences.map((s, i) => <li key={i}><p dir="auto" className="ok">✓ {s.text}</p>{s.wrong.map((w, j) => <p key={j} dir="auto" className="bad">✗ {w}</p>)}</li>)}</ul>
      </>}
      {more?.reading && <>
        <h4>{tx.reading}</h4>
        <div className="adm-cq-passage" dir="auto">{more.reading.passage.map((p, i) => <p key={i}>{p}</p>)}</div>
        <ol className="adm-qs">{more.reading.questions.map((q, i) => (
          <li key={i} className="adm-cq"><p className="adm-cq-prompt" dir="auto"><b>{fd(i + 1)}.</b> {q.prompt}</p>
            <ol className="adm-cq-opts">{q.options.map((o, j) => <li key={j} dir="auto" className={j === q.answer ? "ok" : ""}>{j === q.answer ? "✓ " : ""}{o}</li>)}</ol></li>
        ))}</ol>
      </>}
    </details>
  );
}

/** The review notes on this device: how many, share them as one file, clear them. */
function ReviewNotes({ tx }: { tx: (typeof TEXT)["fa"] }) {
  const n = useNotesCount((c) => c.n);
  const [msg, setMsg] = useState("");
  const share = async () => {
    const { blob, filename } = exportNotes(readNotes());
    const { shareFile } = await import("../../share/export");
    const r = await shareFile(blob, filename, filename);
    if (r !== "failed" && r !== "cancelled") setMsg(tx.shared);
  };
  return (
    <div className="adm-card adm-review" data-testid="review-notes">
      <b>{tx.notes(fd(n))}</b>
      {n === 0 ? <small className="adm-muted">{tx.noNotes}</small> : (
        <div className="adm-review-row">
          <button className="adm-btn" onClick={() => void share()} data-testid="review-share">{tx.share}</button>
          <button className="adm-btn" onClick={() => { if (confirm(tx.confirmClear)) { clearNotes(); setMsg(""); } }}>{tx.clear}</button>
        </div>
      )}
      {msg && <small className="adm-muted" role="status">{msg}</small>}
    </div>
  );
}

export default function ContentPanel() {
  const ui = useStore((s) => s.language) ?? "fa";
  const tx = TEXT[(ui in TEXT ? ui : "fa") as UiLang];
  const [courseId, setCourseId] = useState<CourseId>("code");
  const [lang, setLang] = useState<Lang>(ui === "ps" ? "ps" : "fa");
  const [course, setCourse] = useState<Course | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null); // lesson id being read

  useEffect(() => {
    let live = true;
    setCourse(null); setFailed(false); setOpen(null);
    loadCourse(courseId, lang).then((c) => live && setCourse(c), () => live && setFailed(true));
    return () => { live = false; };
  }, [courseId, lang]);

  const order = useMemo(() => (course ? course.units.flatMap((u) => u.lessons) : []), [course]);
  const q = query.trim().toLowerCase();
  const matches = useMemo(() => (course && q ? order.filter((id) => (course.lessons[id]?.title ?? "").toLowerCase().includes(q) || id.includes(q)) : []), [course, order, q]);
  const courseNames: [string, string][] = COURSE_IDS.map((id) => [id, getOutline(id, lang).name]);

  const controls = (
    <div className="adm-content-ctl">
      <Pick label={tx.course} value={courseId} options={courseNames} onChange={(v) => setCourseId(v as CourseId)} />
      <Seg label={tx.lang} value={lang} options={[["fa", "دری"], ["ps", "پښتو"]]} onChange={(v) => setLang(v as Lang)} />
      <input className="adm-input" type="search" value={query} placeholder={tx.search} aria-label={tx.search} onChange={(e) => { setQuery(e.target.value); setOpen(null); }} />
      <small className="adm-muted">{tx.hint}</small>
      <ReviewNotes tx={tx} />
    </div>
  );

  if (failed) return <>{controls}<p className="adm-note bad">{tx.failed}</p></>;
  if (!course) return <>{controls}<p className="adm-muted">{tx.loading}</p></>;

  if (open && course.lessons[open]) {
    const i = order.indexOf(open);
    const nav = (
      <div className="adm-lnav">
        <button className="adm-btn" onClick={() => setOpen(null)}>{tx.back}</button>
        <button className="adm-btn" disabled={i <= 0} onClick={() => { setOpen(order[i - 1]); window.scrollTo(0, 0); }}>{tx.prev}</button>
        <small className="adm-muted">{fd(i + 1)} / {fd(order.length)}</small>
        <button className="adm-btn" disabled={i >= order.length - 1} onClick={() => { setOpen(order[i + 1]); window.scrollTo(0, 0); }}>{tx.next}</button>
      </div>
    );
    // Review mode (lib/review): the lesson opens as a real lesson with no energy, no progress and a "⚠ problem" button.
    const sameLang = lang === (ui === "ps" ? "ps" : ui === "fa" ? "fa" : null);
    const review = (
      <div className="adm-review-row">
        <button className="adm-btn primary" disabled={!sameLang} data-testid="review-start"
          onClick={() => { if (useStore.getState().course !== courseId) useStore.getState().setCourse(courseId); useReview.getState().start(open); }}>{tx.reviewStart}</button>
        <small className="adm-muted">{!sameLang ? tx.reviewLang : useStore.getState().course !== courseId ? tx.reviewCourse : ""}</small>
      </div>
    );
    return <>{controls}{nav}{review}<LessonView lesson={course.lessons[open]} id={open} tx={tx} />{nav}</>;
  }

  const lessonButton = (id: string) => (
    <li key={id}><button type="button" className="adm-link adm-lesson-link" dir="auto" onClick={() => { setOpen(id); window.scrollTo(0, 0); }}>{course.lessons[id]?.title ?? id}</button></li>
  );

  if (q) return (
    <>{controls}
      {matches.length ? <ul className="adm-card adm-lesson-list">{matches.map(lessonButton)}</ul> : <p className="adm-empty">{tx.noMatch}</p>}
    </>
  );

  return (
    <>{controls}
      <div className="adm-sections">
        {course.sections.map((sec) => {
          const units = sec.units.map((n) => course.units[n]);
          const count = units.reduce((n, u) => n + u.lessons.length, 0);
          const req = sec.requires?.length ? tx.locked(sec.requires.map((r) => course.sections[r]?.title).join("، ")) : sec.requires ? tx.open : "";
          return (
            <details key={sec.id} className="adm-card adm-sec">
              <summary><b dir="auto">{sec.title}</b><small className="adm-muted">{tx.chapters(fd(units.length))} · {tx.lessons(fd(count))}{req ? ` · ${req}` : ""}</small></summary>
              {units.map((u) => (
                <details key={u.id} className="adm-unit">
                  <summary><b dir="auto">{u.title}</b><small className="adm-muted" dir="ltr">{u.id}</small></summary>
                  <p className="adm-muted" dir="auto">{u.description}</p>
                  <ul className="adm-lesson-list">{u.lessons.map(lessonButton)}</ul>
                  <ChapterExtras file={course.unitFiles[u.id]} more={course.more?.[u.id]} tx={tx} />
                </details>
              ))}
            </details>
          );
        })}
      </div>
    </>
  );
}
