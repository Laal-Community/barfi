// THE certificate rules, in one place (pure: no app imports, so the server test can use it too).
//
// 1. Which tracks give a certificate (certEligible):
//      - a language course (English, German, Turkish): a whole CEFR level from A2 up (A2, B1, B2, C1, C2). Never A0 or A1.
//        A sub-course that is not a CEFR level (English cursive handwriting) gives one when it is finished as a whole;
//      - every other course (software engineering): each whole sub-course.
//    No certificate for a step, a unit or a chapter. The server has the same rule
//    (public.certificate_track_eligible in supabase/migrations/0024_certificates_and_pro_invites.sql); a test checks
//    that both agree on every track of every course.
// 2. Unlocking (certUnlocked): an earned certificate opens once at least CERT_INVITES_NEEDED friends joined with the
//    learner's invite links (normal or pro) and finished their first lesson. Certificates the learner already had
//    before this rule ("kept") stay open.
// 3. The Super invite link: PRO_INVITES_NEEDED friends who join with the PRO link (normal links don't count) and finish a
//    first lesson give the INVITER one free month of Super Barfi, once.

export const CERT_INVITES_NEEDED = 2;
export const PRO_INVITES_NEEDED = 3;
/** CEFR levels, lowest first. */
export const CEFR = ["A0", "A1", "A2", "B1", "B2", "C1", "C2"] as const;
/** The lowest CEFR level that gives a certificate. */
export const CERT_MIN_CEFR = "A2";

/** Is this level name a CEFR level ("A2", "b1")? */
export const isCefr = (level: string) => (CEFR as readonly string[]).includes(level.trim().toUpperCase());

/** Does a track with this level give a certificate? CEFR levels from A2 up; a level that is not CEFR (a sub-course of
 * its own, or a course with one track) always does: it is a whole course. */
export function certLevelEligible(level: string): boolean {
  const l = level.trim().toUpperCase();
  if (!isCefr(l)) return true;
  return CEFR.indexOf(l as (typeof CEFR)[number]) >= CEFR.indexOf(CERT_MIN_CEFR);
}

/** Does this track give a certificate? (`level` as the course outline names it, in any app language.) */
export const certEligible = (track: { level: string }) => certLevelEligible(track.level);

export interface InviteCounts {
  /** Friends who joined with the learner's links (normal + pro) and finished a first lesson. */
  invites: number;
  /** Track keys of certificates the learner already had before the invite rule (they stay open). */
  kept?: readonly string[];
}
/** Is this earned certificate open to see, download and share? */
export function certUnlocked(trackKey: string, c: InviteCounts | null | undefined): boolean {
  if (!c) return false;
  return c.invites >= CERT_INVITES_NEEDED || (c.kept ?? []).includes(trackKey);
}
/** "1/2": invites toward the certificate unlock, capped at the goal. */
export const certInviteProgress = (invites: number) => ({ have: Math.min(Math.max(0, invites | 0), CERT_INVITES_NEEDED), need: CERT_INVITES_NEEDED });
/** Pro-link friends toward the free month, capped at the goal. */
export const superProgress = (count: number) => ({ have: Math.min(Math.max(0, count | 0), PRO_INVITES_NEEDED), need: PRO_INVITES_NEEDED });
