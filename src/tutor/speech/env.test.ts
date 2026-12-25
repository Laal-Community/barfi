import { afterEach, describe, expect, it, vi } from "vitest";
import { detectCapabilities } from "./env";

afterEach(() => vi.unstubAllGlobals());

describe("detectCapabilities", () => {
  it("desktop Chrome", () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36", mediaDevices: { getUserMedia: () => {} }, permissions: { query: () => {} } });
    vi.stubGlobal("webkitSpeechRecognition", class {});
    vi.stubGlobal("speechSynthesis", {}); vi.stubGlobal("SpeechSynthesisUtterance", class {});
    const c = detectCapabilities();
    expect(c).toMatchObject({ recognition: true, recognitionFlavor: "webkit", synthesis: true, getUserMedia: true, permissionsApi: true, isDesktopChromium: true, isAndroid: false, isAndroidWebView: false });
  });
  it("Firefox: no recognition", () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0" });
    vi.stubGlobal("webkitSpeechRecognition", undefined); vi.stubGlobal("SpeechRecognition", undefined);
    expect(detectCapabilities()).toMatchObject({ recognition: false, recognitionFlavor: null, isDesktopChromium: false });
  });
  it("Android WebView and iPadOS", () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Linux; Android 14; SM-A146B Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36" });
    expect(detectCapabilities()).toMatchObject({ isAndroid: true, isAndroidWebView: true, isDesktopChromium: false });
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15", maxTouchPoints: 5 });
    expect(detectCapabilities().isIOS).toBe(true);
  });
});
