import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
// One variable font file per script (woff2 only) covers every weight from 100 to 900.
import "@fontsource-variable/vazirmatn/wght.css";
import "./styles.css";
import "./interactive.css";
import "./game.css";
import "./energy.css";
import "./social.css";
import "./art.css";
import "./polish.css";
import "./tokens.css";
import "./visual.css";
import "./press.css";
import App from "./App";
import { Toasts } from "./components/Celebrate";
import { UpdatePrompt } from "./components/UpdatePrompt";
import { useT, Art } from "./components/ui";
import { checkAuthWithin, cloudEnabled, useCloud } from "./lib/supabase";
import { isNative } from "./lib/platform";
import ErrorBoundary from "./components/ErrorBoundary";
import { finishSplash, startSplash } from "./splash/splash";
import { initErrorReporting } from "./lib/errorReport";
import { leaveIfStaticPage } from "./lib/staticPageGuard";

// /download and the other website pages are never the app: an old service worker that answered one with the app is
// dropped and the page fetched again (src/lib/staticPageGuard.ts).
const leaving = leaveIfStaticPage(isNative(), import.meta.env.BASE_URL);

// iOS WebKit only applies :active (the pressed look) on touch when some touchstart listener exists (src/press.css).
if (typeof document !== "undefined") document.addEventListener("touchstart", () => {}, { passive: true });

// Cache the app for offline use; new versions install themselves on the next visit.
// The Android app ships every file inside the APK, so it needs no service worker.
let notifyOffline: (() => void) | null = null;
if (!isNative() && !leaving) registerSW({ immediate: true, onOfflineReady: () => notifyOffline?.() });
else void import("./lib/native").then((m) => m.startNative());

// The launch splash (index.html #splash, src/splash/splash.ts): at least SPLASH_MIN_MS on every open, with the live 3D
// Barfi. In the Android app the native launch screen (a plain background, no logo: android/.../styles.xml) hands over
// to it at once, so there is one splash, not two.
startSplash();
if (isNative()) void import("./lib/native").then((m) => m.hideSplash());

// Crash reports to the admin page's Errors tab (supabase/migrations/0014_client_errors.sql); off without Supabase.
void initErrorReporting().catch(() => {});

// Accounts: when Supabase is configured, learners sign in before using the app (see SignInGate in App.tsx).
// Never wait forever for the saved session: the app opens after AUTH_CHECK_WAIT whatever happens.
if (cloudEnabled) {
  checkAuthWithin();
  void import("./lib/sync").then((m) => m.startSync()).catch(() => useCloud.setState({ checked: true }));
}

function OfflineToast() {
  const t = useT();
  const [show, setShow] = useState(false);
  useEffect(() => { notifyOffline = () => { setShow(true); setTimeout(() => setShow(false), 4000); }; }, []);
  return show ? <div className="toast" role="status"><Art name="wifi" className="art-lead" />{t.offlineReady}</div> : null;
}

if (!leaving) createRoot(document.getElementById("app")!).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
    <OfflineToast />
    <Toasts />
    <UpdatePrompt />
  </StrictMode>,
);
requestAnimationFrame(() => requestAnimationFrame(() => finishSplash()));
