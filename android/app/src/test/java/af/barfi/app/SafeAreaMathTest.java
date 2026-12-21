package af.barfi.app;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class SafeAreaMathTest {

    // Galaxy A15-like portrait window: 1080 x 2340 px, density 2.625, status bar 63 px, 3-button nav bar 126 px.
    private static final int W = 1080, H = 2340, STATUS = 63, NAV = 126;

    @Test
    public void edgeToEdgeWebViewIsCoveredByBothBars() {
        assertArrayEquals(new int[] { 0, STATUS, 0, NAV }, SafeAreaMath.overlap(0, STATUS, 0, NAV, W, H, 0, 0, W, H));
    }

    @Test
    public void paddedWindowLeavesNothingUnderTheBars() {
        // Capacitor pads the window instead on older WebViews: the WebView starts below the status bar and ends above the nav bar.
        assertArrayEquals(new int[] { 0, 0, 0, 0 }, SafeAreaMath.overlap(0, STATUS, 0, NAV, W, H, 0, STATUS, W, H - STATUS - NAV));
    }

    @Test
    public void keyboardOpenMeansNoBottomInset() {
        int ime = 900;
        assertArrayEquals(new int[] { 0, STATUS, 0, 0 }, SafeAreaMath.overlap(0, STATUS, 0, NAV, W, H, 0, 0, W, H - ime));
    }

    @Test
    public void landscapeNavBarOnTheSide() {
        assertArrayEquals(new int[] { 0, STATUS, NAV, 0 }, SafeAreaMath.overlap(0, STATUS, NAV, 0, H, W, 0, 0, H, W));
    }

    @Test
    public void neverNegativeNorLargerThanTheView() {
        int[] o = SafeAreaMath.overlap(0, 5000, 0, 5000, W, H, 0, 0, W, 100);
        assertArrayEquals(new int[] { 0, 100, 0, 100 }, o);
        assertArrayEquals(new int[] { 0, 0, 0, 0 }, SafeAreaMath.overlap(0, STATUS, 0, NAV, W, H, 0, 0, 0, 0));
    }

    @Test
    public void cssPixelsRoundUp() {
        assertEquals(24, SafeAreaMath.toCssPixels(63, 2.625f)); // exactly 24, no float noise rounding it to 25
        assertEquals(48, SafeAreaMath.toCssPixels(126, 2.625f));
        assertEquals(35, SafeAreaMath.toCssPixels(97, 2.8125f)); // 34.49 -> 35, never under the bar
        assertEquals(0, SafeAreaMath.toCssPixels(0, 2.625f));
        assertEquals(0, SafeAreaMath.toCssPixels(-3, 2.625f));
    }

    @Test
    public void scriptSetsAllFourVariables() {
        String js = SafeAreaMath.script(new int[] { 1, 24, 3, 48 });
        assertTrue(js.contains("'--sal','1px'"));
        assertTrue(js.contains("'--sat','24px'"));
        assertTrue(js.contains("'--sar','3px'"));
        assertTrue(js.contains("'--sab','48px'"));
    }
}
