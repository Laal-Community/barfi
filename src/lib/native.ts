// The Android app's native side: splash, status bar, back button, network, sign-in links. Loaded only inside the app.
import { App } from "@capacitor/app";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Network } from "@capacitor/network";
import { handleBack } from "./back";
import { useNet } from "./net";
import { isAuthReturnUrl, PUBLIC_SITE } from "./platform";

/** What the app screen does on a back press with no layer open: go back a screen (true) or nothing to go back to (false). */
let navigateBack: () => boolean = () => false;
export const setNavigateBack = (f: () => boolean) => { navigateBack = f; };

/** Light or dark status bar icons to match the app's theme. */
export async function themeStatusBar(dark: boolean) {
  try {
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: dark ? "#151b26" : "#ffffff" });
  } catch { /* edge-to-edge Android ignores the colour; the page draws behind the bar */ }
}

/** A sign-in link came back into the app (Google), by its scheme or the verified https App Link: finish signing in. */
async function openUrl(url: string) {
  // A study buddy invite link (https://barfiaf.vercel.app/i/CODE) opened the app: offer the invite.
  const invite = await import("./invite");
  const code = (() => { try { const u = new URL(url); return u.host === new URL(PUBLIC_SITE).host ? invite.inviteCodeFromLocation(u.pathname, u.search) : null; } catch { return null; } })();
  if (code) {
    const { knownLearnerNow } = await import("./knownLearner");
    invite.savePendingInvite(code, knownLearnerNow());
    void import("./deferredInvite").then((d) => d.markDeferredChecked()); // the link itself carried the invite
    window.dispatchEvent(new Event("barfi:invite"));
    return;
  }
  if (!isAuthReturnUrl(url)) return;
  const { finishNativeSignIn } = await import("./sync");
  await finishNativeSignIn(url);
}

export async function startNative() {
  document.documentElement.classList.add("native");
  // Every character's 3D now ships inside the APK (owner decision, Dec 23 2026). Versions 0.17.5/0.17.6 downloaded it
  // after install into Directory.Data/barfi-assets: that copy is no longer used, so free the space once.
  void import("@capacitor/filesystem").then(({ Filesystem, Directory }) =>
    Filesystem.rmdir({ path: "barfi-assets", directory: Directory.Data, recursive: true })).catch(() => {});
  // Server-trusted time: the phone's monotonic counter (lib/nativeClock), read now and again on every resume.
  const clock = import("./nativeClock").then((m) => m.refreshNativeClock()).catch(() => false);
  App.addListener("backButton", () => {
    if (handleBack()) return;
    if (navigateBack()) return;
    void App.exitApp();
  });
  App.addListener("appUrlOpen", ({ url }) => void openUrl(url));
  // Opened from a cold start by the sign-in link (or an invite link).
  void App.getLaunchUrl().then(async (r) => { if (r?.url) await openUrl(r.url); }).catch(() => {}).finally(() => {
    // First launch after installing from an invite link: pick the invite up from the clipboard or the invite page's
    // pending claim (lib/deferredInvite.ts). Once per install; waits a moment so the app has focus (clipboard reads
    // need it on Android 10+).
    setTimeout(() => { void import("./deferredInvite").then((d) => d.runDeferredInvite()).catch(() => {}); }, 1500);
  });
  // Back in the foreground: save anything waiting (lessons finished offline) and refresh offline lessons.
  // Back after more than a minute away: the launch splash plays again over the app as it is (the learner's screen,
  // lesson and scroll stay where they were underneath), like a fresh open (src/splash/splash.ts).
  let pausedAt = 0;
  App.addListener("pause", () => { pausedAt = Date.now(); });
  App.addListener("resume", () => {
    const away = pausedAt ? Date.now() - pausedAt : 0;
    pausedAt = 0;
    void import("../splash/splash").then((s) => { if (s.shouldReplay(away)) s.replaySplash(); }).catch(() => {});
    // Read the counter again before anything uses the time (the WebView's own counter pauses in the background).
    void clock.then(() => import("./nativeClock")).then((m) => m.refreshNativeClock()).catch(() => false)
      .finally(() => window.dispatchEvent(new Event("barfi:resume")));
  });
  try {
    const st = await Network.getStatus();
    useNet.setState({ online: st.connected });
    Network.addListener("networkStatusChange", (s) => {
      const was = useNet.getState().online;
      useNet.setState({ online: s.connected });
      if (s.connected && !was) window.dispatchEvent(new Event("online"));
      if (!s.connected && was) window.dispatchEvent(new Event("offline"));
    });
  } catch { /* keep navigator.onLine */ }
}

/** Hide the native launch screen as soon as the web splash (index.html #splash) is on screen: it carries the whole
 *  splash, so the native one is only a plain background of the same colour for the first moment. */
export function hideSplash() {
  void SplashScreen.hide({ fadeOutDuration: 150 }).catch(() => {});
}
