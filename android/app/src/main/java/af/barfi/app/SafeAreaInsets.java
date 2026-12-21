package af.barfi.app;

import android.view.View;
import android.view.ViewTreeObserver;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.WebViewListener;
import java.util.Arrays;

/**
 * Tells the page how much of the WebView the system bars cover, as CSS variables on {@code <html>}:
 * {@code --sat}, {@code --sab}, {@code --sal}, {@code --sar} (top, bottom, left, right, in CSS pixels).
 *
 * <p>Why: with targetSdk 35+ Android draws every app edge to edge, so the status bar and the navigation bar (the gesture
 * handle, or the |||, ○ and &lt; buttons of 3-button navigation) sit on top of the page. The page pads itself with
 * {@code --safe-*} (src/styles.css), the larger of {@code env(safe-area-inset-*)} and these variables, but the Android
 * System WebView often reports {@code env(safe-area-inset-*)} as 0 (older WebViews, and some vendor builds).
 *
 * <p>How: the overlap is measured, not assumed. It is the part of the WebView's own rectangle that lies under the
 * window's system bars and display cutout ({@link ViewCompat#getRootWindowInsets}). Capacitor's SystemBars either
 * lets the WebView draw under the bars (newer WebViews) or pads the window so it does not (older ones); measuring
 * gives the right answer in both cases, with the keyboard open (the WebView then ends above the navigation bar), and
 * after rotation, a navigation-mode change or a window resize. It does not replace any insets listener, so
 * Capacitor's own handling (and the WebView's env() support) keep working unchanged.
 */
final class SafeAreaInsets {

    private final Bridge bridge;
    private final WebView webView;
    /** The last values sent to the page, so a layout pass with nothing new sends nothing. Null forces a send. */
    private int[] sent;

    private SafeAreaInsets(Bridge bridge) {
        this.bridge = bridge;
        this.webView = bridge.getWebView();
    }

    /** Starts keeping the page's --sat/--sab/--sal/--sar up to date. Call once the bridge exists (after super.onCreate). */
    static void install(Bridge bridge) {
        if (bridge == null || bridge.getWebView() == null) return;
        new SafeAreaInsets(bridge).start();
    }

    private void start() {
        // Every layout pass: rotation, resize, split screen, the keyboard, a change of navigation mode or bar visibility.
        ViewTreeObserver.OnGlobalLayoutListener onLayout = this::push;
        webView.getViewTreeObserver().addOnGlobalLayoutListener(onLayout);
        // A new page starts without the variables (they live on its <html>): send them again.
        bridge.addWebViewListener(
            new WebViewListener() {
                @Override
                public void onPageCommitVisible(WebView view, String url) {
                    resend();
                }

                @Override
                public void onPageLoaded(WebView view) {
                    resend();
                }
            }
        );
        webView.post(this::push);
    }

    private void resend() {
        sent = null;
        push();
    }

    private void push() {
        if (!webView.isAttachedToWindow()) return;
        WindowInsetsCompat root = ViewCompat.getRootWindowInsets(webView);
        if (root == null) return;
        Insets bars = root.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
        View window = webView.getRootView();
        int[] at = new int[2];
        webView.getLocationInWindow(at);
        int[] px = SafeAreaMath.overlap(
            bars.left, bars.top, bars.right, bars.bottom,
            window.getWidth(), window.getHeight(),
            at[0], at[1], webView.getWidth(), webView.getHeight()
        );
        float density = webView.getResources().getDisplayMetrics().density;
        int[] css = { SafeAreaMath.toCssPixels(px[0], density), SafeAreaMath.toCssPixels(px[1], density), SafeAreaMath.toCssPixels(px[2], density), SafeAreaMath.toCssPixels(px[3], density) };
        if (Arrays.equals(css, sent)) return;
        sent = css;
        webView.evaluateJavascript(SafeAreaMath.script(css), null);
    }
}
