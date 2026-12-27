import { useEffect, useRef, useState, type ReactNode } from "react";
import { GIS_READY_MS, type GoogleCredential } from "../lib/googleIdentity";

/**
 * Barfi's Google pill. On the website (when Google Identity Services is on for this origin) Google's own button is laid
 * invisibly over the pill, so a tap opens Google's popup, which names Barfi / barfiaf.vercel.app, and the ID token comes
 * back through `onToken`. The pill underneath runs `onRedirect` (the old Supabase redirect) whenever Google's button is
 * not there: not ready within GIS_READY_MS, the app build, or a popup that brought nothing back within GIS_READY_MS
 * after it was opened. The pill is only disabled while `busy`, never waiting on Google.
 */
export function GoogleButton({ className, busy, onRedirect, onToken, children }: {
  className: string; busy: boolean; onRedirect(): void; onToken(c: GoogleCredential): void; children: ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [passThrough, setPassThrough] = useState(false);
  const tokenRef = useRef(onToken);
  tokenRef.current = onToken;
  const got = useRef(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      const gis = await import("../lib/googleIdentity");
      if (!live || !slot.current || !wrap.current || !gis.gisAllowed(window.location.origin)) return;
      const box = wrap.current.getBoundingClientRect();
      const ok = await gis.mountGoogleButton(slot.current, {
        width: box.width,
        onCredential: (c) => { got.current = true; tokenRef.current(c); },
      });
      if (!live || !ok || !slot.current || !wrap.current) return;
      // Stretch Google's button over the whole pill so no part of the pill is left to the redirect.
      const frame = slot.current.querySelector("iframe");
      const fr = frame?.getBoundingClientRect(), wr = wrap.current.getBoundingClientRect();
      if (fr && fr.width && fr.height) slot.current.style.transform = `scale(${wr.width / fr.width}, ${wr.height / fr.height})`;
      setReady(true);
    })().catch(() => {});
    return () => { live = false; };
  }, []);

  // A tap on Google's button moves focus into its frame. If no credential has come back GIS_READY_MS later, let the next
  // tap reach the pill (redirect) instead; Google's frame stays mounted so a popup still open can finish.
  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onBlur = () => setTimeout(() => {
      const a = document.activeElement;
      if (a instanceof HTMLIFrameElement && slot.current?.contains(a) && !timer) {
        got.current = false;
        timer = setTimeout(() => { timer = undefined; if (!got.current) setPassThrough(true); }, GIS_READY_MS);
      }
    }, 0);
    window.addEventListener("blur", onBlur);
    return () => { window.removeEventListener("blur", onBlur); if (timer) clearTimeout(timer); };
  }, [ready]);

  const overlayOn = ready && !passThrough && !busy;
  return (
    <div ref={wrap} className="gis-wrap">
      <button type="button" className={className} disabled={busy} onClick={onRedirect} tabIndex={overlayOn ? -1 : 0}>{children}</button>
      <div className="gis-overlay" aria-hidden={!overlayOn} style={{ pointerEvents: overlayOn ? "auto" : "none" }}>
        <div ref={slot} className="gis-slot" />
      </div>
    </div>
  );
}
