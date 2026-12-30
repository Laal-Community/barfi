// Whether this app already knows the learner at the moment an invite link is opened: signed in (or a saved web
// session), or progress on this device (lessons finished, also as a guest). Such a learner is not new, so the invite
// gives no referral (lib/invite savePendingInvite → public.buddy_accept's p_existing).
import { useStore } from "../store";
import { useCloud } from "./supabase";
import { hasSavedSession } from "./guest";
import { isNative } from "./platform";

export function knownLearnerNow(): boolean {
  if (useCloud.getState().user) return true;
  if (!isNative() && hasSavedSession()) return true; // the native app always reports a session store; the user check covers it
  return (useStore.getState().completed?.length ?? 0) > 0;
}
