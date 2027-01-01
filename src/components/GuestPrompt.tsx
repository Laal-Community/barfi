import { useCallback, useEffect, useState } from "react";
import { AccountSheet } from "./Account";
import { cloudEnabled, useCloud } from "../lib/supabase";
import { useNet } from "../lib/net";
import { lastAsked, markAsked, mayAsk, probeCloud, useGuest } from "../lib/guest";
import { useGuestT } from "../i18n/guest";
import { useStore } from "../store";

/** Set once the "first lesson finished, save it" sheet was shown, so it is shown only once per device. */
const FIRST_KEY = "barfi-guest-first-asked";
const firstAsked = () => { try { return localStorage.getItem(FIRST_KEY) === "1"; } catch { return true; } };
const markFirst = () => { try { localStorage.setItem(FIRST_KEY, "1"); } catch { /* ignore */ } };

/**
 * Offers a guest (lib/guest) to sign in once the device is really online: when the app opens online, on every
 * reconnect, and after a finished lesson (`nudge` changes). Dismissable, and offered again at most every PROMPT_GAP.
 * Right after a guest's very first lesson it is offered once regardless of the gap, as a celebration ("your first
 * lesson is done, make an account to keep it") that opens on sign-up: try first, sign up after.
 */
export function GuestPrompt({ nudge = 0 }: { nudge?: number }) {
  const guest = useGuest((g) => g.guest);
  const signedIn = useCloud((c) => !!c.user);
  const online = useNet((n) => n.online);
  const g = useGuestT();
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState(false);

  const tryAsk = useCallback(async () => {
    if (!cloudEnabled || !useGuest.getState().guest || useCloud.getState().user) return;
    if (!mayAsk(Date.now(), lastAsked())) return;
    if (!(await probeCloud())) return; // the browser says online; make sure the sign-in server really answers
    if (!useGuest.getState().guest || useCloud.getState().user) return;
    markAsked();
    setOpen(true);
  }, []);

  useEffect(() => { if (online && guest) void tryAsk(); }, [online, guest, tryAsk]);
  useEffect(() => {
    if (!nudge || !online) return;
    const g0 = useGuest.getState().guest, done = useStore.getState().completed.length;
    if (cloudEnabled && g0 && !useCloud.getState().user && done === 1 && !firstAsked()) {
      void probeCloud().then((ok) => { if (!ok || useCloud.getState().user) return; markFirst(); markAsked(); setFirst(true); setOpen(true); });
      return;
    }
    void tryAsk();
  }, [nudge]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (signedIn) setOpen(false); }, [signedIn]);

  if (!open || signedIn || !guest) return null;
  return <AccountSheet initial={first ? "signUp" : "signIn"} onClose={() => { markAsked(); setOpen(false); setFirst(false); }}
    intro={first ? { title: g.trialTitle, body: g.trialBody, later: g.later } : { title: g.onlineTitle, body: g.onlineBody, later: g.later }} />;
}
