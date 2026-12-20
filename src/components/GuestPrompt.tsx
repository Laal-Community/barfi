import { useCallback, useEffect, useState } from "react";
import { AccountSheet } from "./Account";
import { cloudEnabled, useCloud } from "../lib/supabase";
import { useNet } from "../lib/net";
import { lastAsked, markAsked, mayAsk, probeCloud, useGuest } from "../lib/guest";
import { useGuestT } from "../i18n/guest";

/**
 * Offers a guest (lib/guest) to sign in once the device is really online: when the app opens online, on every
 * reconnect, and after a finished lesson (`nudge` changes). Dismissable, and offered again at most every PROMPT_GAP.
 */
export function GuestPrompt({ nudge = 0 }: { nudge?: number }) {
  const guest = useGuest((g) => g.guest);
  const signedIn = useCloud((c) => !!c.user);
  const online = useNet((n) => n.online);
  const g = useGuestT();
  const [open, setOpen] = useState(false);

  const tryAsk = useCallback(async () => {
    if (!cloudEnabled || !useGuest.getState().guest || useCloud.getState().user) return;
    if (!mayAsk(Date.now(), lastAsked())) return;
    if (!(await probeCloud())) return; // the browser says online; make sure the sign-in server really answers
    if (!useGuest.getState().guest || useCloud.getState().user) return;
    markAsked();
    setOpen(true);
  }, []);

  useEffect(() => { if (online && guest) void tryAsk(); }, [online, guest, tryAsk]);
  useEffect(() => { if (nudge && online) void tryAsk(); }, [nudge]);
  useEffect(() => { if (signedIn) setOpen(false); }, [signedIn]);

  if (!open || signedIn || !guest) return null;
  return <AccountSheet onClose={() => { markAsked(); setOpen(false); }} intro={{ title: g.onlineTitle, body: g.onlineBody, later: g.later }} />;
}
