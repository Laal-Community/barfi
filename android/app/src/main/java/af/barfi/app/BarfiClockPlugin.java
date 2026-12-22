package af.barfi.app;

import android.os.SystemClock;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The phone's monotonic clock for src/lib/nativeClock.ts. SystemClock.elapsedRealtime() counts milliseconds since the
 * phone booted, including deep sleep, and cannot be changed from the settings (unlike System.currentTimeMillis()).
 * With the boot count it tells the app how much time really passed since the server last told it the time, even after
 * the app was closed, so changing the phone's date or time can't grant a streak day or refill energy.
 */
@CapacitorPlugin(name = "BarfiClock")
public class BarfiClockPlugin extends Plugin {

    @PluginMethod
    public void now(PluginCall call) {
        JSObject r = new JSObject();
        r.put("elapsed", SystemClock.elapsedRealtime());
        int boot = -1;
        try {
            boot = Settings.Global.getInt(getContext().getContentResolver(), Settings.Global.BOOT_COUNT, -1);
        } catch (Exception ignored) {
            // Some phones hide the boot count: the app then treats each start as a new session (like the web).
        }
        r.put("boot", boot);
        call.resolve(r);
    }
}
