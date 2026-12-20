// Merging a guest's progress into an account on sign-in (see lib/guest).
//
// The rule (documented in docs/offline-guest.md):
// - What the guest EARNED on this device since guest mode began (XP, XP per day, gems earned and spent, perfect
//   lessons, words, quests) is ADDED on top of the account's own totals. What the device held before guest mode began
//   (for example an older copy of this same account) is not added again: those values only take the larger, as in
//   every other merge. So nothing is lost and nothing is counted twice.
// - Lessons, achievements, bought items, flash cards etc. are united as in lib/progress mergeProgress.
// - The account's streak continues through the days the guest studied (an account streak is never cut short by a
//   fresh guest streak). An account with no streak takes the guest's.
// - The account's name and avatar are kept; a new (empty) account takes the guest's. The app language and the open
//   course follow this device, which is what the learner was just using.
// - A brand-new account (no cloud copy) simply takes the guest's progress as it is.
import type { SyncedProgress } from "../store";
import type { GuestBaseline } from "./guest";
import { mergeProgress } from "./progress";
import { advanceStreak } from "./streak";

const gained = (now: number | undefined, was: number | undefined) => Math.max(0, (now ?? 0) - (was ?? 0));

export function mergeGuest(local: SyncedProgress, cloud: SyncedProgress | null, base: GuestBaseline): SyncedProgress {
  if (!cloud) return local;
  const m = mergeProgress(local, cloud);

  const xp = Math.max(local.xp, cloud.xp + gained(local.xp, base.xp));
  const history: Record<string, number> = { ...m.history };
  const guestDays: string[] = [];
  for (const [day, v] of Object.entries(local.history)) {
    const g = gained(v, base.history[day]);
    if (!g) continue;
    guestDays.push(day);
    history[day] = Math.max(v, (cloud.history[day] ?? 0) + g);
  }
  const today = m.today.date && history[m.today.date] !== undefined ? { date: m.today.date, xp: Math.max(m.today.xp, history[m.today.date]) } : m.today;

  let { streak, freezes, shieldDays } = m;
  if (cloud.streak.last) {
    streak = { ...cloud.streak }; freezes = cloud.freezes;
    shieldDays = [...cloud.shieldDays];
    for (const day of guestDays.sort()) {
      if (day <= streak.last) continue;
      const next = advanceStreak(streak, freezes, day);
      streak = next.streak; freezes = next.freezes;
      if (next.covered.length) shieldDays = [...shieldDays, ...next.covered];
    }
    // A streak the guest built that ends later and is longer (e.g. a long offline run) is not thrown away either.
    if (local.streak.last >= streak.last && local.streak.count > streak.count) streak = { ...local.streak };
    shieldDays = [...new Set(shieldDays)].sort().slice(-60);
  }

  return {
    ...m,
    xp,
    history,
    today,
    streak,
    freezes,
    shieldDays,
    bestStreak: Math.max(m.bestStreak, streak.count),
    gems: {
      earned: Math.max(local.gems.earned, cloud.gems.earned + gained(local.gems.earned, base.gemsEarned)),
      spent: Math.max(local.gems.spent, cloud.gems.spent + gained(local.gems.spent, base.gemsSpent)),
    },
    perfectLessons: Math.max(local.perfectLessons, cloud.perfectLessons + gained(local.perfectLessons, base.perfectLessons)),
    wordsLearned: Math.max(local.wordsLearned, cloud.wordsLearned + gained(local.wordsLearned, base.wordsLearned)),
    questsClaimed: Math.max(local.questsClaimed, cloud.questsClaimed + gained(local.questsClaimed, base.questsClaimed)),
    profile: cloud.profile ?? local.profile,
    language: local.language ?? cloud.language,
    course: local.course ?? cloud.course,
    updatedAt: Math.max(m.updatedAt ?? 0, Date.now()),
  };
}
