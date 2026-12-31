// Super Barfi tab: two tabs at the top, "Call Barfi" (the voice tutor's home: level, privacy, start; then the session
// itself, shown full-screen without the tabs) and "Text Barfi" (a text chat, TextBarfi.tsx). The last tab and chat
// language are remembered (settings only). Lazy-loaded with the tab (Shell.tsx), so none of this is in the main bundle.
import { useEffect, useState } from "react";
import { useLang, useT, mascotImg, Art } from "../../components/ui";
import { Live3D } from "../../three/Live3D";
import { TUTOR } from "../../i18n/tutor";
import { isNative } from "../../lib/platform";
import { useTutor } from "./useTutor";
import { TutorSession } from "./TutorSession";
import { TutorReview } from "./TutorReview";
import { TIcon } from "./icons";
import { TextBarfi } from "./TextBarfi";
import { loadSuperUi, saveSuperUi, type SuperTab, type SuperUi } from "../chat";
import { LEVELS } from "../../../api/_lib/tutor/contract";
import type { Level } from "../types";
import { useSuperText, type SuperText } from "../../i18n/superPlan";
import { useCloud } from "../../lib/supabase";
import { fetchTutorPlan, callMinutes, useTutorPlan, counted } from "../plan";
import { fd } from "../../lib/text";
import { SuperInviteBanner } from "../../components/SuperInvite";
import "./tutor.css";

export default function SuperBarfi({ onBuySuper = () => {} }: { onBuySuper?(): void }) {
  const lang = useLang();
  const st = useSuperText();
  const signedIn = useCloud((c) => !!c.user);
  useEffect(() => { if (signedIn) void fetchTutorPlan(); }, [signedIn]);
  const tt = TUTOR[lang];
  const t = useT();
  const tutor = useTutor(lang);
  const { view } = tutor;

  const [ui, setUiState] = useState<SuperUi>(loadSuperUi);
  const setUi = (p: Partial<SuperUi>) => setUiState((u) => { const n = { ...u, ...p }; saveSuperUi(n); return n; });

  if (view.phase === "review" || (view.phase === "ending" && !view.active)) return <TutorReview tutor={tutor} />;
  if (view.phase !== "idle" && view.phase !== "error") return <TutorSession tutor={tutor} />;
  return (
    <div className="super-barfi" data-testid="super-barfi" data-tab={ui.tab}>
      <SuperTabs tab={ui.tab} tt={tt} onTab={(tab) => setUi({ tab })} />
      <div role="tabpanel" id={`super-panel-${ui.tab}`} aria-labelledby={`super-tab-${ui.tab}`}>
        {ui.tab === "call"
          ? <TutorHome tutor={tutor} tt={tt} st={st} premium={t.premiumBadge} signedIn={signedIn} onBuySuper={onBuySuper} />
          : <div className="tutor-home tb-home">{!signedIn && <p className="tutor-notice" role="status" data-testid="tutor-sign-in">{st.signIn}</p>}<TextBarfi tt={tt} st={st} uiLang={lang} chatLang={ui.chatLang ?? lang} onChatLang={(chatLang) => setUi({ chatLang })} onBuySuper={onBuySuper} /></div>}
      </div>
      {/* A free month of Super for inviting 3 friends with the Super link (hidden for guests and until migration 0024). */}
      <div className="super-invite-box"><SuperInviteBanner variant="section" /></div>
    </div>
  );
}

function SuperTabs({ tab, tt, onTab }: { tab: SuperTab; tt: (typeof TUTOR)["fa"]; onTab(t: SuperTab): void }) {
  const tabs: { id: SuperTab; label: string; icon: "mic" | "text" }[] = [{ id: "call", label: tt.tabCall, icon: "mic" }, { id: "text", label: tt.tabText, icon: "text" }];
  const move = (dir: number) => onTab(tabs[(tabs.findIndex((x) => x.id === tab) + dir + tabs.length) % tabs.length].id);
  return (
    <div className="super-tabs" role="tablist" aria-label={tt.tabsLabel}
      onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); move(1); } }}>
      {tabs.map((x) => (
        <button key={x.id} type="button" role="tab" id={`super-tab-${x.id}`} data-testid={`super-tab-${x.id}`} aria-selected={tab === x.id} aria-controls={`super-panel-${x.id}`}
          tabIndex={tab === x.id ? 0 : -1} className={`super-tab ${tab === x.id ? "on" : ""}`} onClick={() => onTab(x.id)}>
          <TIcon name={x.icon} />{x.label}
        </button>
      ))}
    </div>
  );
}

/** The free plan is used up: what Super adds and a button to the Buy Super page. */
export function SuperUpsell({ title, body, st, onBuySuper, testId }: { title: string; body: string; st: SuperText; onBuySuper(): void; testId: string }) {
  return (
    <div className="super-upsell card" role="alert" data-testid={testId}>
      <strong><Art name="sparkles" className="art-lead" />{title}</strong>
      <p>{body}</p>
      <button type="button" className="btn primary wide" data-testid="get-super" onClick={onBuySuper}>{st.getSuper}</button>
    </div>
  );
}

function TutorHome({ tutor, tt, st, premium, signedIn, onBuySuper }: { tutor: ReturnType<typeof useTutor>; tt: (typeof TUTOR)["fa"]; st: SuperText; premium: string; signedIn: boolean; onBuySuper(): void }) {
  const { view } = tutor;
  const [level, setLevel] = useState<Level>(view.settings.level);
  const native = isNative();
  const quota = useTutorPlan((p) => p.call);
  const isErr = view.phase === "error" && !!view.notice;
  const limit = isErr && view.notice === "limit";
  // Super never sees a counter or a limit: a used-up Super plan reads only "Barfi is busy, try again later"
  const superBusy = isErr && view.notice === "busy" && quota?.plan === "super";
  const problem = limit ? null : superBusy ? st.superBusy : isErr && view.notice === "sign-in" ? st.signIn
    : isErr && view.notice! in tt.problems ? tt.problems[view.notice as keyof typeof tt.problems] : null;
  const freeLeft = counted(quota) ? quota.remaining : null;
  const plusPlan = quota?.plan === "plus";
  const limitTitle = plusPlan ? st.plusCallLimitTitle : st.callLimitTitle, limitBody = plusPlan ? st.plusCallLimitBody : st.callLimitBody;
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
          <div><h2 id="th-title">{tt.tutorTitle}</h2><small>{st.minutes(fd(callMinutes(quota)))}</small></div>
        </div>
        <p className="th-pitch">{tt.tutorPitch}</p>
        <fieldset className="th-levels">
          <legend>{tt.levelQ}</legend>
          {LEVELS.map((l) => (
            <button key={l} type="button" data-testid={`tutor-level-${l}`} className={`th-level ${level === l ? "on" : ""}`} aria-pressed={level === l} onClick={() => setLevel(l)}>{tt.levels[l]}</button>
          ))}
        </fieldset>
        {limit && <SuperUpsell title={limitTitle} body={limitBody} st={st} onBuySuper={onBuySuper} testId="tutor-limit" />}
        {!signedIn && !problem && <p className="tutor-notice" role="status" data-testid="tutor-sign-in">{st.signIn}</p>}
        {problem && <p className="tutor-notice" role="alert" data-testid={view.notice === "offline" ? "tutor-offline" : view.notice === "unconfigured" ? "tutor-unconfigured" : "tutor-error"}>{problem}</p>}
        {unconfigured && !problem && <p className="tutor-notice" role="status" data-testid="tutor-unconfigured">{tt.problems.unconfigured}</p>}
        {!limit && freeLeft !== 0 && (
          <button data-testid={view.phase === "error" ? "tutor-retry" : "tutor-start"} className="btn primary wide big-cta th-start" disabled={view.phase === "starting" || unconfigured || !signedIn} onClick={() => void tutor.start(level)}>
            <TIcon name="mic" />{view.phase === "error" ? tt.retry : tt.start}
          </button>
        )}
        {freeLeft !== null && !limit && (freeLeft > 0
          ? <p className="th-free muted" data-testid="tutor-free-left">{(plusPlan ? st.plusCallsLeft : st.callsLeft)(fd(freeLeft))}</p>
          : <SuperUpsell title={limitTitle} body={limitBody} st={st} onBuySuper={onBuySuper} testId="tutor-limit" />)}
        <p className="th-privacy"><TIcon name="lock" />{tt.privacy} {native ? tt.privacyAndroid : tt.privacyWeb}</p>
        {view.caps.stt === false && <p className="th-privacy">{tt.noStt}</p>}
      </section>

    </div>
  );
}
