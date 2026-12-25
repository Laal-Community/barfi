// Super Barfi tab: two tabs at the top, "Call Barfi" (the voice tutor's home: level, privacy, start; then the session
// itself, shown full-screen without the tabs) and "Text Barfi" (a text chat, TextBarfi.tsx). The last tab and chat
// language are remembered (settings only). Lazy-loaded with the tab (Shell.tsx), so none of this is in the main bundle.
import { useState } from "react";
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
import "./tutor.css";

export default function SuperBarfi() {
  const lang = useLang();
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
          ? <TutorHome tutor={tutor} tt={tt} premium={t.premiumBadge} />
          : <div className="tutor-home tb-home"><TextBarfi tt={tt} uiLang={lang} chatLang={ui.chatLang ?? lang} onChatLang={(chatLang) => setUi({ chatLang })} /></div>}
      </div>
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

function TutorHome({ tutor, tt, premium }: { tutor: ReturnType<typeof useTutor>; tt: (typeof TUTOR)["fa"]; premium: string }) {
  const { view } = tutor;
  const [level, setLevel] = useState<Level>(view.settings.level);
  const native = isNative();
  const problem = view.phase === "error" && view.notice && view.notice in tt.problems ? tt.problems[view.notice as keyof typeof tt.problems] : null;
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
          <div><h2 id="th-title">{tt.tutorTitle}</h2><small>{tt.minutes5}</small></div>
        </div>
        <p className="th-pitch">{tt.tutorPitch}</p>
        <fieldset className="th-levels">
          <legend>{tt.levelQ}</legend>
          {LEVELS.map((l) => (
            <button key={l} type="button" data-testid={`tutor-level-${l}`} className={`th-level ${level === l ? "on" : ""}`} aria-pressed={level === l} onClick={() => setLevel(l)}>{tt.levels[l]}</button>
          ))}
        </fieldset>
        {problem && <p className="tutor-notice" role="alert" data-testid={view.notice === "offline" ? "tutor-offline" : view.notice === "unconfigured" ? "tutor-unconfigured" : "tutor-error"}>{problem}</p>}
        {unconfigured && !problem && <p className="tutor-notice" role="status" data-testid="tutor-unconfigured">{tt.problems.unconfigured}</p>}
        <button data-testid={view.phase === "error" ? "tutor-retry" : "tutor-start"} className="btn primary wide big-cta th-start" disabled={view.phase === "starting" || unconfigured} onClick={() => void tutor.start(level)}>
          <TIcon name="mic" />{view.phase === "error" ? tt.retry : tt.start}
        </button>
        <p className="th-privacy"><TIcon name="lock" />{tt.privacy} {native ? tt.privacyAndroid : tt.privacyWeb}</p>
        {view.caps.stt === false && <p className="th-privacy">{tt.noStt}</p>}
      </section>

      <p className="th-soon muted">{tt.teacherSoon}</p>
    </div>
  );
}
