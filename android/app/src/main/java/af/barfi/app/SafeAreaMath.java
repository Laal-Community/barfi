package af.barfi.app;

import java.util.Locale;

/** The arithmetic behind {@link SafeAreaInsets}, kept free of Android classes so it runs in plain JVM unit tests. */
final class SafeAreaMath {

    private SafeAreaMath() {}

    /**
     * How far the system bars reach into the WebView, in physical pixels: {left, top, right, bottom}.
     * The bars cover {@code barLeft} pixels from the window's left edge, {@code barTop} from its top, and so on; the
     * WebView sits at ({@code x}, {@code y}) in the window with the given size. Nothing is ever negative.
     */
    static int[] overlap(
        int barLeft, int barTop, int barRight, int barBottom,
        int windowWidth, int windowHeight,
        int x, int y, int width, int height
    ) {
        if (width <= 0 || height <= 0 || windowWidth <= 0 || windowHeight <= 0) return new int[] { 0, 0, 0, 0 };
        int left = clamp(barLeft - x, width);
        int top = clamp(barTop - y, height);
        int right = clamp((x + width) - (windowWidth - barRight), width);
        int bottom = clamp((y + height) - (windowHeight - barBottom), height);
        return new int[] { left, top, right, bottom };
    }

    private static int clamp(int v, int max) {
        return Math.max(0, Math.min(v, max));
    }

    /** Physical pixels to CSS pixels, rounded up like Chromium does for env(safe-area-inset-*), so nothing slips under a bar by 1px. */
    static int toCssPixels(int px, float density) {
        if (px <= 0 || density <= 0) return 0;
        return (int) Math.ceil(px / density - 0.001f);
    }

    /** The JavaScript that sets the variables; {left, top, right, bottom} in CSS pixels. */
    static String script(int[] css) {
        return String.format(
            Locale.US,
            "(function(){var s=document.documentElement&&document.documentElement.style;if(!s)return;" +
            "s.setProperty('--sal','%dpx');s.setProperty('--sat','%dpx');s.setProperty('--sar','%dpx');s.setProperty('--sab','%dpx');" +
            "try{window.dispatchEvent(new Event('barfi:insets'))}catch(e){}})();",
            css[0], css[1], css[2], css[3]
        );
    }
}
