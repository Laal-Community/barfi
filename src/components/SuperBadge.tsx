// The small verified badge beside the name of a learner who has a plan right now: blue for Barfi Super, gray for Barfi
// Plus, nothing for the free plan. ONE component for every
// place a learner's name is shown (feed, people, friends, study buddies, friend streaks, league table, profile, who
// congratulated, invite sheet, nudges, admin lists). Whether it shows: lib/superBadge.ts. The same seal is drawn on the
// public certificate page (public/verify/index.html, kept equal by a test).
import { useEffect } from "react";
import { useStore } from "../store";
import { tierOf } from "../lib/superPlan";
import { badgeTier, requestSuperBadges, useSuperBadges } from "../lib/superBadge";

/** The seal's outline (24×24), a ten-lobed rosette; the check is BADGE_CHECK. */
export const BADGE_SEAL = "M12 3Q15.6 0.9 17.3 4.7Q21.5 5.1 20.6 9.2Q23.7 12 20.6 14.8Q21.5 18.9 17.3 19.3Q15.6 23.1 12 21Q8.4 23.1 6.7 19.3Q2.5 18.9 3.4 14.8Q0.3 12 3.4 9.2Q2.5 5.1 6.7 4.7Q8.4 0.9 12 3Z";
export const BADGE_CHECK = "M7.6 12.3l3 3 5.9-6.2";

export const BADGE_TEXT = {
  fa: { label: "سوپر برفی", tip: "عضو سوپر برفی" },
  ps: { label: "سوپر برفي", tip: "د سوپر برفي غړی" },
  en: { label: "Barfi Super", tip: "Barfi Super member" },
} as const;
/** Barfi Plus's gray badge. ps: needs native review. */
export const PLUS_BADGE_TEXT = {
  fa: { label: "برفی پلاس", tip: "عضو برفی پلاس" },
  ps: { label: "برفي پلس", tip: "د برفي پلس غړی" },
  en: { label: "Barfi Plus", tip: "Barfi Plus member" },
} as const;
/** Badge colours: Super blue, Plus gray. */
export const BADGE_FILL = { super: "#1d8cf0", plus: "#8a94a3" } as const;
export type BadgeLang = keyof typeof BADGE_TEXT;
export const badgeText = (lang: string | null | undefined) => BADGE_TEXT[lang === "ps" ? "ps" : lang === "en" ? "en" : "fa"];

/** Just the picture (no data): for places that already know the learner is Super. */
export function SuperBadgeIcon({ lang, size = 16, className = "", tier = "super" }: { lang?: string | null; size?: number; className?: string; tier?: "super" | "plus" }) {
  const t = tier === "plus" ? PLUS_BADGE_TEXT[lang === "ps" ? "ps" : lang === "en" ? "en" : "fa"] : badgeText(lang);
  return (
    <span className={`super-badge ${tier === "plus" ? "plus-badge" : ""} ${className}`} role="img" aria-label={t.label} title={t.tip}
      {...(tier === "plus" ? { "data-plus-badge": "" } : { "data-super-badge": "" })}>
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
        <path d={BADGE_SEAL} fill={BADGE_FILL[tier]} />
        <path d={BADGE_CHECK} fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/**
 * The badge for one learner, when they have Super right now. `me` = the signed-in learner's own name (their own
 * Super status, works offline); otherwise `userId` is looked up (batched with every other name on the screen).
 */
export function SuperBadge({ userId, me = false, size = 16, className }: { userId?: string | null; me?: boolean; size?: number; className?: string }) {
  const lang = useStore((s) => s.language);
  const ownTier = useStore((s) => (me ? tierOf(s) : "free"));
  const known = useSuperBadges((s) => (userId && !me ? s.known[userId] : undefined));
  useEffect(() => { if (!me && userId) requestSuperBadges([userId]); }, [me, userId]);
  const tier = badgeTier({ me, ownTier, known });
  if (!tier) return null;
  return <SuperBadgeIcon lang={lang} size={size} className={className} tier={tier} />;
}
