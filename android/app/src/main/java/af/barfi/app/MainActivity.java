package af.barfi.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The home-screen widget's bridge (src/lib/widget.ts); must be registered before the bridge starts.
        registerPlugin(BarfiWidgetPlugin.class);
        // Google sign-in in a Custom Tab of a browser that has them (src/lib/authTab.ts).
        registerPlugin(BarfiAuthTabPlugin.class);
        // The phone's monotonic clock for server-trusted time (src/lib/nativeClock.ts).
        registerPlugin(BarfiClockPlugin.class);
        // The voice tutor's ears and voice: SpeechRecognizer + TextToSpeech (src/tutor/platform/android.ts).
        registerPlugin(BarfiVoicePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Android 15+ draws the page under the status bar and the navigation bar. Tell the page how much they cover
        // (--sat/--sab/--sal/--sar), since the WebView's env(safe-area-inset-*) is often 0 (SafeAreaInsets.java).
        SafeAreaInsets.install(getBridge());
    }
}
