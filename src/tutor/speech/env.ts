// What this browser can do for the tutor's voice. Every feature is detected, never assumed: Firefox has no speech
// recognition, most Android WebViews have neither recognition nor speechSynthesis, iOS Safari needs a tap before it
// will speak, and recognition needs a secure context (https or localhost). Pure reads of globalThis, so tests stub them.

export interface RecognitionCtorLike { new (): unknown }

export interface WebSpeechCapabilities {
  /** SpeechRecognition or webkitSpeechRecognition exists. */
  recognition: boolean;
  /** Which constructor: "standard", "webkit" (Chrome, Safari, Edge today) or null. */
  recognitionFlavor: "standard" | "webkit" | null;
  /** speechSynthesis + SpeechSynthesisUtterance exist. */
  synthesis: boolean;
  /** navigator.mediaDevices.getUserMedia exists (needs https). */
  getUserMedia: boolean;
  /** navigator.permissions.query exists (Safari < 16 and some WebViews lack it). */
  permissionsApi: boolean;
  /** https / localhost. Recognition and the microphone refuse to start elsewhere. */
  secureContext: boolean;
  /** <audio> playback exists (the cloud voice). */
  audioElement: boolean;
  /** Platform hints that change behaviour (not for feature gating). */
  isAndroid: boolean;
  isIOS: boolean;
  /** An Android WebView (not Chrome): Web Speech there is unreliable, use the native plugin instead. */
  isAndroidWebView: boolean;
  /** Desktop Chrome / Edge (Chromium, not Android): has the ~15-second network-voice cutoff. */
  isDesktopChromium: boolean;
}

type G = Record<string, unknown> & { navigator?: Navigator & { userAgentData?: { mobile?: boolean } }; isSecureContext?: boolean };
const g = (): G => globalThis as unknown as G;

export function recognitionCtor(): RecognitionCtorLike | null {
  const w = g();
  return (w.SpeechRecognition as RecognitionCtorLike | undefined) ?? (w.webkitSpeechRecognition as RecognitionCtorLike | undefined) ?? null;
}

export function userAgent(): string {
  try { return g().navigator?.userAgent ?? ""; } catch { return ""; }
}

export function detectCapabilities(): WebSpeechCapabilities {
  const w = g();
  const nav = w.navigator;
  const ua = userAgent();
  const isAndroid = /Android/i.test(ua);
  // iPadOS 13+ reports itself as a Mac; touch points tell them apart.
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && Number((nav as { maxTouchPoints?: number } | undefined)?.maxTouchPoints ?? 0) > 1);
  const isAndroidWebView = isAndroid && (/; wv\)/i.test(ua) || /Version\/[\d.]+ Chrome\/[\d.]+ Mobile/i.test(ua));
  const isChromium = /Chrome\/|Chromium\/|Edg\//i.test(ua) && !/OPR\/|SamsungBrowser/i.test(ua);
  return {
    recognition: !!recognitionCtor(),
    recognitionFlavor: w.SpeechRecognition ? "standard" : w.webkitSpeechRecognition ? "webkit" : null,
    synthesis: typeof w.speechSynthesis === "object" && w.speechSynthesis !== null && typeof w.SpeechSynthesisUtterance === "function",
    getUserMedia: typeof nav?.mediaDevices?.getUserMedia === "function",
    permissionsApi: typeof nav?.permissions?.query === "function",
    secureContext: w.isSecureContext !== false,
    audioElement: typeof w.Audio === "function",
    isAndroid, isIOS, isAndroidWebView,
    isDesktopChromium: isChromium && !isAndroid && !isIOS,
  };
}
