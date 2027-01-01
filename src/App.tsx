import { lazy, Suspense, useEffect, useState } from "react";
import { useStore } from "./store";
import { useLang, Loading } from "./components/ui";
import { Shell, lastSegment, type View } from "./screens/Shell";
import type { Run } from "./screens/Session";
import { PasswordRecovery, AccountSheet } from "./components/Account";
import { cloudEnabled, useCloud } from "./lib/supabase";
import { startReminders } from "./lib/reminders";
import { TEACHER_ENABLED } from "./lib/config";
import { useStreakBadge } from "./components/StreakWidget";
import { handlePayReturn } from "./lib/pay";
import { isNative } from "./lib/platform";
import { useNet } from "./lib/net";
import { useSocial } from "./lib/socialStore";
import { useProgressWatchers } from "./lib/appWatchers";
import { ReminderAsk } from "./components/ReminderAsk";
import { InstallPrompt } from "./components/InstallPrompt";
import { detectKeyboard } from "./lib/keys";
import { StreakSheets } from "./components/StreakSheets";
import { inviteCodeFromLocation, savePendingInvite } from "./lib/invite";
import { authGate, hasSavedSession, needsGuest, probeCloud, startGuest, useGuest } from "./lib/guest";
import { GuestPrompt } from "./components/GuestPrompt";
import { knownLearnerNow } from "./lib/knownLearner";

// Screens that are not the home screen load on demand, keeping the first download small.
// The lesson screen is fetched in idle time once home shows (warmSession), so the first lesson opens with no wait;
// once fetched it renders directly, with no Suspense fallback.
const loadSession = () => import("./screens/Session");
let SessionReady: (typeof import("./screens/Session"))["Session"] | null = null;
const SessionLazy = lazy(() => loadSession().then((m) => { SessionReady = m.Session; return { default: m.Session }; }));
function warmSession() {
  if (SessionReady) return;
  const go = () => { void loadSession().then((m) => { SessionReady = m.Session; }).catch(() => { /* offline: it loads on open */ }); };
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 1200);
}
import { ResetUndoBar } from "./components/ResetUndo";
import { sharedProfileId } from "./lib/profileLink";
import { useStudyClock } from "./lib/studyTracker";
import { initAnalytics, trackScreen } from "./lib/analytics";
import { SuperLockSheet, type SuperLockKind } from "./components/SuperLock";
import { canJump, logJump, readJumpLog } from "./lib/superPerks";
import { hasPerks } from "./lib/superPlan";
import { JUMP_PREFIX } from "./lib/path";
import { useReview } from "./lib/review";
import { today } from "./lib/text";
import type { PracticeMode } from "./lib/practice";
const BuddyLayer = lazy(() => import("./components/StudyBuddies").then((m) => ({ default: m.BuddyLayer })));
const SuperAnnouncement = lazy(() => import("./components/SuperAnnouncement").then((m) => ({ default: m.SuperAnnouncement })));
const Onboarding = lazy(() => import("./screens/Onboarding").then((m) => ({ default: m.Onboarding })));

/** Light or dark (from the setting or the device) and the accent theme bought in the shop. */
function useTheme() {
  const mode = useStore((s) => s.themeMode);
  const accent = useStore((s) => s.equipped?.theme ?? "barfi");
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = mode === "dark" || (mode !== "light" && !!mq?.matches);
      root.dataset.theme = dark ? "dark" : "light";
      root.style.colorScheme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#151b26" : "#3b78c2");
      if (isNative()) void import("./lib/native").then((m) => m.themeStatusBar(dark));
    };
    apply();
    mq?.addEventListener?.("change", apply);
    return () => mq?.removeEventListener?.("change", apply);
  }, [mode]);
  useEffect(() => { document.documentElement.dataset.accent = accent; }, [accent]);
}

/** Keep the next lessons of the open course saved for offline use (lib/offline), refreshed as the learner moves on. */
function useOfflineLessons() {
  const course = useStore((s) => s.course), lang = useStore((s) => s.language);
  const done = useStore((s) => s.completed.length);
  const online = useNet((n) => n.online);
  useEffect(() => {
    if (!lang) return;
    const id = setTimeout(() => {
      void import("./lib/offline").then((m) => m.prepareOffline(course, lang, useStore.getState().completed, online));
    }, 2500);
    return () => clearTimeout(id);
  }, [course, lang, done, online]);
}

export default function App() {
  const lang = useLang();
  const hasLanguage = useStore((s) => !!s.language);
  const hasProfile = useStore((s) => !!s.profile);
  const signedIn = useCloud((c) => !!c.user);
  const authChecked = useCloud((c) => c.checked);
  const guest = useGuest((g) => g.guest);
  const unreachable = useGuest((g) => g.unreachable);
  const online = useNet((n) => n.online);
  // Offline (or with the sign-in server out of reach) a learner without a session uses the app as a guest (lib/guest).
  const gateInput = { cloud: cloudEnabled, checked: authChecked, signedIn, guest, online, savedSession: hasSavedSession(), unreachable };
  const gate = authGate(gateInput);
  const enterGuest = needsGuest(gateInput);
  useEffect(() => { if (enterGuest) startGuest(useStore.getState()); }, [enterGuest]);
  // At the sign-in gate, check that the server really answers; if not, open the app as a guest.
  const atGate = gate === "signin";
  useEffect(() => {
    if (!atGate) return;
    let live = true;
    void probeCloud().then((ok) => { if (live && !ok && !useCloud.getState().user) useGuest.setState({ unreachable: true }); });
    return () => { live = false; };
  }, [atGate]);
  // A finished lesson is a good moment to offer a guest the sign-in sheet again (GuestPrompt).
  const [lessonsDone, setLessonsDone] = useState(0);
  // A study buddy invite link (/i/CODE or ?invite=CODE): kept through sign-in, then offered by BuddyLayer.
  useState(() => {
    const code = inviteCodeFromLocation(location.pathname, location.search, import.meta.env.BASE_URL);
    if (!code) return;
    savePendingInvite(code, knownLearnerNow());
    const url = new URL(location.href); url.pathname = import.meta.env.BASE_URL; url.searchParams.delete("invite"); history.replaceState(history.state, "", url);
  });
  // A home-screen shortcut opens the app on a tab (?view=profile).
  const [view, setView] = useState<View>(() => {
    // A shared profile link (?u=<id>) opens that learner's profile.
    const shared = sharedProfileId(location.search);
    if (shared) {
      useSocial.getState().openPeople({ kind: "learner", id: shared }, true);
      const url = new URL(location.href); url.searchParams.delete("u"); history.replaceState(history.state, "", url);
      return "people";
    }
    const v = new URLSearchParams(location.search).get("view");
    // League and feed are the two halves of the community tab; ?view=community opens the half chosen last.
    // ?view=super (the /super page's button) opens Buy Super.
    return v === "profile" || v === "practice" || v === "league" || v === "feed" ? v : v === "community" ? lastSegment() : v === "super" || v === "superPlan" ? "superPlan" : "learn";
  });
  const [active, setActive] = useState<Run | null>(null);
  // Admin review mode (lib/review): the Content tab asks for a lesson; it opens here with no energy and no progress.
  const reviewPending = useReview((r) => r.pending);
  useEffect(() => { if (reviewPending) { const id = useReview.getState().take(); if (id) setActive({ type: "path", itemId: id, review: true }); } }, [reviewPending]);
  const [lock, setLock] = useState<SuperLockKind | null>(null);
  const [teacherDraft, setTeacherDraft] = useState("");
  // Screens visited, for the Android back button (the website keeps its own browser history).
  const [trail, setTrail] = useState<View[]>([]);
  const go = (v: View) => { if (v !== view) setTrail((t) => [...t, view].slice(-20)); setView(v); };
  useTheme();
  useStreakBadge();
  useProgressWatchers();
  useOfflineLessons();
  // Certificates of tracks that no longer give one (A0, A1) leave this device once; the rest are kept (share/milestones).
  useEffect(() => { void import("./share/milestones").then((m) => m.cleanupCerts()).catch(() => {}); }, []);
  useStudyClock(!!active); // learning time for the calendar heatmap (lib/studyTime)
  useEffect(() => {
    if (!isNative()) return;
    void import("./lib/native").then((m) => m.setNavigateBack(() => {
      if (view === "people" && useSocial.getState().backPeople()) return true;
      if (trail.length) { setView(trail[trail.length - 1]); setTrail(trail.slice(0, -1)); window.scrollTo({ top: 0 }); return true; }
      if (view !== "learn") { setView("learn"); return true; }
      return false; // home: leave the app
    }));
  }, [view, trail]);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Number hints on answer options appear once a physical keyboard is used (lib/keys.ts).
  useEffect(() => detectKeyboard(), []);
  useEffect(() => {
    const s = useStore.getState();
    // Progress saved before achievements existed: unlock what was already earned (gems only, no XP).
    s.checkAchievements(true);
    s.ensureQuests();
    if (s.reminders) startReminders();
  }, []);

  // Back from HesabPay checkout (/?pay=…): open the shop and wait there for the server to confirm the payment.
  useEffect(() => {
    if (!signedIn && cloudEnabled) return;
    if (new URLSearchParams(window.location.search).has("pay")) { setView("shop"); void handlePayReturn(); }
  }, [signedIn]);

  // Google Analytics (lib/analytics): loaded once after the address above is cleaned; one page view per screen,
  // named by the screen only (never what the learner types).
  useEffect(() => { initAnalytics(); }, []);
  const screen = gate === "loading" ? "" : gate === "signin" ? "signin" : !hasLanguage || !hasProfile ? "onboarding" : active ? "lesson" : view;
  useEffect(() => { if (screen) trackScreen(screen); }, [screen]);
  // Home is showing: get the lesson screen ready so a lesson opens at once.
  useEffect(() => { if (gate !== "loading" && gate !== "signin" && hasLanguage && hasProfile) warmSession(); }, [gate, hasLanguage, hasProfile]);

  // Sign-in is required online: nothing else opens until the learner is signed in. Offline the app opens as a guest.
  if (gate === "loading") return <Loading screen />;
  if (gate === "signin") return <><AccountSheet required onClose={() => {}} /><PasswordRecovery /></>;
  if (!hasLanguage || !hasProfile) return <><Suspense fallback={<Loading screen />}><Onboarding /></Suspense><PasswordRecovery /><ResetUndoBar /></>;
  const Session = SessionReady ?? SessionLazy;
  if (active) return <Suspense fallback={<Loading screen />}><Session key={JSON.stringify(active)} run={active}
    onExit={() => { setActive(null); setLessonsDone((n) => n + 1); if (active.type === "path" && !active.review) { setView("learn"); setTrail([]); } }}
    onRestart={() => { const r = active; setActive(null); setTimeout(() => setActive(r)); }}
    onAskTeacher={TEACHER_ENABLED ? (draft) => { setActive(null); setTeacherDraft(draft); go("teacher"); } : undefined}
    onBuySuper={() => { setActive(null); go("superPlan"); }} /></Suspense>;
  // Super-only perks (lib/superPerks.ts): a second jump exam in one week, and mistakes practice, show the lock sheet.
  const startItem = (id: string) => {
    if (id.startsWith(JUMP_PREFIX)) {
      const d = today();
      if (!canJump(readJumpLog(), d, hasPerks())) { setLock("jump"); return; }
      if (!hasPerks()) logJump(d);
    }
    setActive({ type: "path", itemId: id });
  };
  const startPractice = (mode: PracticeMode) => {
    if (mode === "mistakes" && !hasPerks()) { setLock("mistakes"); return; }
    setActive({ type: "practice", mode });
  };
  return <><ResetUndoBar /><Shell view={view} setView={go} onStart={startItem} onPractice={startPractice}
    teacherDraft={teacherDraft} clearDraft={() => setTeacherDraft("")} /><StreakSheets onShop={() => go("shop")} /><ReminderAsk />{!isNative() && <InstallPrompt />}<Suspense fallback={null}><BuddyLayer /></Suspense><PasswordRecovery /><GuestPrompt nudge={lessonsDone} />
    {/* The Super invite announcement: on the 1st, 4th, 7th, … opening, on the Learn tab only (never in onboarding or a lesson). */}
    <Suspense fallback={null}><SuperAnnouncement home={view === "learn"} /></Suspense>
    {lock && <SuperLockSheet kind={lock} onClose={() => setLock(null)} onBuy={() => { setLock(null); go("superPlan"); }} />}</>;
}
