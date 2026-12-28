import { useState } from "react";
import { useStore, GOALS } from "../store";
import { UI } from "../i18n/ui";
import { Option, Speech, useT, useLang, mascot, mascotImg } from "../components/ui";
import { characters, img, getOutline, partSections, isLanguageCourse, PICK_COURSES, type CourseOutline } from "../content";
import type { CourseId } from "../content/schema";
import { fd } from "../lib/text";
import { pathItems, FINAL_PREFIX } from "../lib/path";

/** A language course's A0 sections (alphabet and first words) passed over for learners who already know some of the
 * language: their section finals, which open A1 (everything before the furthest done item counts as done, see
 * lib/path doneChecker). English keeps its A0 in its own part (content/courses/abc); German has A0 sections of its own. */
export const a0Items = (course: CourseOutline) => {
  const a0 = new Set([...partSections(course.id), ...course.sections.filter((s) => s.level === "A0").map((s) => s.id)]);
  return [...a0].map((id) => `${FINAL_PREFIX}${id}`).filter((id) => pathItems(course).some((it) => it.id === id));
};
import { AvatarBuilder } from "../components/AvatarBuilder";
import { randomAvatar, type AvatarConfig } from "../components/Avatar";
import { LegalLinks } from "../components/LegalLinks";
import { Barfi, Mascot } from "../mascot";
import { useComplianceT, type AgeGroup } from "../i18n/compliance";

type Step = "lang" | "age" | "course" | "name" | "avatar" | "level" | "reason" | "goal" | "start" | "done";

// Barfi asks a few friendly questions on the first visit.
export function Onboarding() {
  const store = useStore();
  const t = useT(), lang = useLang(), c = useComplianceT();
  const [o, setO] = useState({ age: null as AgeGroup | null, parentOk: false, step: store.language ? 1 : 0, course: store.course as CourseId, name: store.profile?.name ?? "", level: null as number | null, reason: null as number | null, goal: 1, start: 0, avatar: randomAvatar() as AvatarConfig });
  const steps: Step[] = ["lang", "age", "course", "name", "avatar", "level", "reason", "goal", ...(o.level === 2 && o.course === "code" ? ["start" as const] : []), "done"];
  const key = steps[o.step];
  // Each course asks why in its own words (programming, English, German, Turkish, the alphabet).
  const why = o.course === "code" ? { q: t.onb.reasonQ, reasons: t.onb.reasons as [string, string][], replies: t.onb.reasonReply } : t.whyBy[o.course as "en" | "de" | "tr" | "abc"];
  const set = (p: Partial<typeof o>) => setO((x) => ({ ...x, ...p }));
  const Friends = () => <div className="welcome-friends">{characters.guides.map((c) => <Mascot key={c.id} src={img(c.image)} still label={`${c.name[lang]} · ${c.home[lang]}`} />)}</div>;

  if (key === "lang") {
    return (
      <section className="welcome">
        <Barfi className="welcome-mascot" state="wave" label={mascot.name.fa} />
        <h1>برفی <span>Barfi</span></h1>
        <p className="welcome-lead">{UI.fa.hello}<br /><span lang="ps">{UI.ps.hello}</span></p>
        <p className="welcome-sub">{UI.fa.helloSub}</p>
        <h2>{UI.fa.chooseLang} <span lang="ps">· {UI.ps.chooseLang}</span></h2>
        <div className="lang-choices">
          <button className="lang-card" onClick={() => { store.setLanguage("fa"); set({ step: 1 }); }}><span className="lang-big">فارسی</span><small>Persian</small></button>
          <button className="lang-card" lang="ps" onClick={() => { store.setLanguage("ps"); set({ step: 1 }); }}><span className="lang-big">پښتو</span><small>Pashto</small></button>
        </div>
        <Friends />
        <LegalLinks />
      </section>
    );
  }

  const ob = t.onb;
  const pct = Math.round((o.step / (steps.length - 1)) * 100);
  let q = "", body: React.ReactNode = null, ready = true, image = mascotImg("wave");
  if (key === "age") {
    // Age group before anything personal (the name comes later). Under 13: a parent or guardian must agree first.
    q = c.ageQ; ready = o.age !== null && (o.age !== "u13" || o.parentOk);
    const ages: [AgeGroup, string][] = [["u13", "seedling"], ["13-15", "sprout"], ["16+", "tree"]];
    body = <>
      <p className="onb-sub">{c.ageWhy}</p>
      <div className="choices">{ages.map(([a, e]) => <Option key={a} selected={o.age === a} emoji={e} title={c.ages[a]} onClick={() => set({ age: a, parentOk: a === "u13" ? o.parentOk : false })} />)}</div>
      {o.age === "u13" && <div className="card parent-consent" role="group" aria-labelledby="parent-title">
        <h3 id="parent-title">{c.parentTitle}</h3>
        <p>{c.parentBody}</p>
        <label className="check-line"><input type="checkbox" checked={o.parentOk} onChange={(e) => set({ parentOk: e.target.checked })} /><span>{c.parentCheck}</span></label>
        <LegalLinks />
      </div>}
      {o.age === "13-15" && <p className="onb-sub teen-note" role="note">{c.teenNote}</p>}
    </>;
  }
  if (key === "course") { q = t.courseQ; body = <div className="choices">{PICK_COURSES.map((k) => { const [e, ti, sub] = t.courses[k]; return <Option key={k} selected={o.course === k} emoji={e} title={ti} sub={sub} onClick={() => set({ course: k, level: null })} />; })}</div>; }
  if (key === "name") { q = ob.nameQ; ready = !!o.name.trim(); body = <input className="answer-input name-input" aria-label={ob.namePh} maxLength={24} autoComplete="given-name" placeholder={ob.namePh} value={o.name} dir="auto" autoFocus onChange={(e) => set({ name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && o.name.trim()) next(); }} />; }
  if (key === "avatar") { q = t.avatarQ; body = <AvatarBuilder value={o.avatar} onChange={(avatar) => set({ avatar })} />; }
  if (key === "level") {
    // Each course asks about its own subject: English, German, Turkish, or programming.
    const [lq, levels] = o.course === "en" ? [t.levelQEn, t.levelsEn] : o.course === "de" ? [t.levelQDe, t.levelsDe] : o.course === "tr" ? [t.levelQTr, t.levelsTr] : [ob.levelQ, ob.levels];
    q = lq(o.name); ready = o.level !== null; body = <div className="choices">{levels.map(([e, ti, sub], i) => <Option key={i} selected={o.level === i} emoji={e} title={ti} sub={sub} onClick={() => set({ level: i })} />)}</div>; }
  if (key === "reason") { q = why.q; ready = o.reason !== null; body = <div className="choices">{why.reasons.map(([e, ti], i) => <Option key={i} selected={o.reason === i} emoji={e} title={ti} onClick={() => set({ reason: i })} />)}</div>; }
  if (key === "goal") { q = ob.goalQ; body = <div className="choices">{GOALS.map((g, i) => <button key={i} className={`choice opt goal-opt ${o.goal === i ? "selected" : ""}`} aria-pressed={o.goal === i} onClick={() => set({ goal: i })}><strong>{ob.minutes(fd(g.min))}</strong><small>{ob.goals[i]}</small></button>)}</div>; }
  if (key === "start") { q = ob.startQ; body = <div className="choices">{ob.starts.map(([e, ti, sub], i) => <Option key={i} selected={o.start === i} emoji={e} title={ti} sub={sub} onClick={() => set({ start: i })} />)}</div>; }
  if (key === "done") { image = mascotImg("celebrate"); q = `${ob.doneTitle(o.name)} ${why.replies[o.reason ?? 3]}`; body = <><p className="onb-sub">{ob.doneSub(fd(GOALS[o.goal].min))}</p><Friends /></>; }

  function next() {
    if (key !== "done") return set({ step: o.step + 1 });
    // A language from zero starts with its A0 sections (the alphabet and first words); anyone who knows some of it starts at A1.
    const skip = o.start === 1 && o.level === 2 && o.course === "code"
      ? pathItems(getOutline("code", lang)).filter((it) => it.unit === 0).map((it) => it.id)
      : isLanguageCourse(o.course) && (o.level ?? 0) > 0 ? a0Items(getOutline(o.course, lang)) : [];
    const course: CourseId = o.course;
    store.finishOnboarding({ name: o.name.trim(), level: o.level, reason: o.reason, goal: o.goal, avatar: o.avatar, ...(o.age ? { age: o.age } : {}), ...(o.age === "u13" ? { parentConsent: o.parentOk } : {}) }, course, skip);
  }
  function back() {
    if (o.step === 0) return;
    if (o.step === 1) store.setLanguage(null);
    set({ step: o.step - 1 });
  }

  return (
    <div className="session onb">
      <header className="session-top"><button className="icon-btn back" aria-label={ob.back} onClick={back}>→</button><div className="progress"><span style={{ width: `${pct}%` }} /></div></header>
      <div className="session-body">
        <Speech image={image} className={`big ${key === "done" ? "done" : ""}`}><strong className="q">{q}</strong></Speech>
        {body}
      </div>
      <footer className="session-foot"><button className="btn primary wide" disabled={!ready} onClick={next}>{key === "done" ? t.startCourse : t.continue}</button></footer>
    </div>
  );
}
