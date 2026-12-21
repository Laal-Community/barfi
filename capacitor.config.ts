import type { CapacitorConfig } from "@capacitor/cli";

// The Android app wraps the same web build (dist/) and ships it inside the APK, so the whole app opens with no network.
// appId is the Android package name: change it here (and in android/app/build.gradle) before the first store upload.
const config: CapacitorConfig = {
  appId: "af.barfi.app",
  appName: "Barfi",
  webDir: "dist",
  android: {
    // The app is served from https://localhost inside the APK; no remote server.
    allowMixedContent: false,
    backgroundColor: "#f7f9fc",
  },
  plugins: {
    SplashScreen: {
      // A plain background (no logo) hidden as soon as the web splash is on screen (src/main.tsx -> lib/native.ts);
      // the web splash (index.html #splash) is the one splash. The 3000 ms is only the safety net.
      launchAutoHide: false,
      launchShowDuration: 3000,
      backgroundColor: "#e2eeff",
      androidScaleType: "CENTER_INSIDE",
      showSpinner: false,
    },
    // Dark icons on the light app background; the app switches them for the dark theme (src/lib/native.ts).
    StatusBar: { backgroundColor: "#ffffff", style: "LIGHT" },
    // The page draws edge to edge (viewport-fit=cover) and pads itself with env(safe-area-inset-*).
    SystemBars: { insetsHandling: "css", initialViewportFitValueHint: "cover" },
    // Streak reminders (src/lib/localReminders.ts): Barfi's white flame in the status bar, tinted Barfi blue.
    LocalNotifications: { smallIcon: "ic_stat_barfi", iconColor: "#3B78C2" },
  },
};

export default config;
