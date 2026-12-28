import { useLang, useT } from "./ui";
import { legalHref, openLegalLink } from "../lib/legalLinks";
import { useComplianceT } from "../i18n/compliance";

/**
 * Links to the public Privacy Policy, Terms of Service, Refund Policy and Cookie Policy (static pages at /privacy,
 * /terms, /refund and /cookies, src/legal/).
 * In the Android app they open https://barfiaf.vercel.app/… in the in-app browser (src/lib/legalLinks.ts).
 */
export function LegalLinks({ className = "" }: { className?: string }) {
  const t = useT(), lang = useLang(), c = useComplianceT();
  return (
    <footer className={`legal-links ${className}`.trim()}>
      <a href={legalHref("privacy", lang)} onClick={openLegalLink}>{t.privacyPolicy}</a>
      <span aria-hidden="true"> · </span>
      <a href={legalHref("terms", lang)} onClick={openLegalLink}>{t.termsOfService}</a>
      <span aria-hidden="true"> · </span>
      <a href={legalHref("refund", lang)} onClick={openLegalLink}>{c.refundPolicy}</a>
      <span aria-hidden="true"> · </span>
      <a href={legalHref("cookies", lang)} onClick={openLegalLink}>{c.cookiePolicy}</a>
    </footer>
  );
}
