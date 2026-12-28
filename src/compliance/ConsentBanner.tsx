// The cookie notice (launch checklist): shown once, only in builds where Google Analytics is on, until the learner
// answers. Barfi's own storage is essential and is simply explained; the one real choice is analytics, with
// "Allow" and "No, essential only" given the same weight. Nothing non-essential loads before an answer.
import { analyticsEnabled } from "../lib/analytics";
import { needsConsentQuestion, setAnalyticsConsent, useConsent } from "../lib/consent";
import { useComplianceT } from "../i18n/compliance";
import { useLang } from "../components/ui";
import { legalHref, openLegalLink } from "../lib/legalLinks";

export function ConsentBanner({ enabled }: { enabled?: boolean } = {}) {
  const consent = useConsent((s) => s.consent);
  const c = useComplianceT(), lang = useLang();
  if (!needsConsentQuestion(consent, enabled)) return null;
  return (
    <section className="consent-banner" role="region" aria-labelledby="consent-title">
      <h2 id="consent-title" className="consent-title">{c.consentTitle}</h2>
      <p className="consent-body">{c.consentBody} <a href={legalHref("cookies", lang)} onClick={openLegalLink}>{c.cookiePolicy}</a></p>
      <div className="consent-actions">
        <button type="button" className="btn small consent-btn" onClick={() => setAnalyticsConsent(false)}>{c.consentDecline}</button>
        <button type="button" className="btn small consent-btn" onClick={() => setAnalyticsConsent(true)}>{c.consentAccept}</button>
      </div>
    </section>
  );
}

/** Profile setting: change the analytics choice any time. */
export function AnalyticsSetting({ enabled }: { enabled?: boolean } = {}) {
  const consent = useConsent((s) => s.consent);
  const c = useComplianceT();
  if (!(enabled ?? analyticsEnabled())) return null;
  const on = consent?.analytics === true;
  return (
    <>
      <h3 className="sub-title">{c.analyticsTitle}</h3>
      <p className="hint-line">{c.analyticsHint}</p>
      <div className="goal-chips two">
        <button type="button" className={`chip-btn ${on ? "active" : ""}`} aria-pressed={on} onClick={() => setAnalyticsConsent(true)}><strong>{c.analyticsOn}</strong></button>
        <button type="button" className={`chip-btn ${!on ? "active" : ""}`} aria-pressed={!on} onClick={() => setAnalyticsConsent(false)}><strong>{c.analyticsOff}</strong></button>
      </div>
    </>
  );
}
