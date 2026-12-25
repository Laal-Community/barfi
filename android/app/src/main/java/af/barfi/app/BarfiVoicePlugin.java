package af.barfi.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Barfi's voice for the AI tutor (src/tutor/platform/android.ts). The WebView has no usable Web Speech API, so the
 * tutor listens with Android's SpeechRecognizer and speaks with Android's TextToSpeech, both through this plugin.
 *
 * <ul>
 *   <li>startListening: one utterance, partial results as "partial" events, resolves {matches, confidences}; rejects
 *       with the SpeechRecognizer error name as the code (ERROR_NO_MATCH, ERROR_NETWORK, ...). The microphone is on only
 *       while a startListening call is open. No audio is kept.</li>
 *   <li>speak: resolves {status: done|stopped|error}; "ttsStart" when audio starts and "ttsRange" for each word the
 *       engine starts (UtteranceProgressListener.onRangeStart), in char offsets of the whole text, for lip sync.</li>
 *   <li>Audio focus: exclusive while listening (music pauses so the mic hears the learner), "may duck" while speaking.
 *       Losing focus (a call, another app) or the app going to the background stops both and sends "interrupted".
 *       "resumed" tells the page the app is back; nothing restarts by itself.</li>
 * </ul>
 */
@CapacitorPlugin(
    name = "BarfiVoice",
    permissions = { @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }) }
)
public class BarfiVoicePlugin extends Plugin {

    private final Handler main = new Handler(Looper.getMainLooper());

    // ---- recognition state (main thread only)
    private SpeechRecognizer recognizer;
    private PluginCall listenCall;
    private boolean retriedOnline;

    // ---- synthesis state (main thread only)
    private TextToSpeech tts;
    /** -1 not started, 0 starting, 1 ready, 2 failed. */
    private int ttsState = -1;
    private final List<Runnable> ttsWaiting = new ArrayList<>();
    private PluginCall speakCall;
    private String speakId;
    private int[] chunkOffsets = new int[0];
    private boolean speakStarted;

    // ---- audio focus
    private AudioManager audio;
    private AudioFocusRequest focusRequest;

    @Override
    public void load() {
        audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
    }

    // =============================================================================================================
    // Availability

    @PluginMethod
    public void isAvailable(PluginCall call) {
        main.post(() -> {
            final boolean recognition = SpeechRecognizer.isRecognitionAvailable(getContext());
            final boolean onDevice = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
            withTts(() -> {
                JSObject r = new JSObject();
                r.put("recognition", recognition);
                r.put("onDeviceRecognition", onDevice);
                r.put("tts", ttsState == 1);
                call.resolve(r);
            });
        });
    }

    /** {tts: "available" | "missing-data" | "not-supported" | "unknown"} for a BCP-47 language. */
    @PluginMethod
    public void isLanguageAvailable(PluginCall call) {
        final String lang = call.getString("lang", "en-US");
        main.post(() -> withTts(() -> {
            JSObject r = new JSObject();
            r.put("tts", ttsState == 1 ? ttsLanguageState(tts.isLanguageAvailable(Locale.forLanguageTag(lang))) : "unknown");
            call.resolve(r);
        }));
    }

    @PluginMethod
    public void getVoices(PluginCall call) {
        final String lang = call.getString("lang");
        main.post(() -> withTts(() -> {
            JSArray list = new JSArray();
            if (ttsState == 1) {
                for (Voice v : voicesFor(lang)) {
                    JSObject o = new JSObject();
                    o.put("name", v.getName());
                    o.put("lang", v.getLocale().toLanguageTag());
                    o.put("quality", v.getQuality());
                    o.put("latency", v.getLatency());
                    o.put("network", v.isNetworkConnectionRequired());
                    o.put("installed", !notInstalled(v));
                    list.put(o);
                }
            }
            JSObject r = new JSObject();
            r.put("voices", list);
            call.resolve(r);
        }));
    }

    // =============================================================================================================
    // Speech recognition

    @PluginMethod
    public void startListening(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            // The page asks first (from the learner's tap); this is the safety net.
            requestPermissionForAlias("microphone", call, "micPermissionAnswered");
            return;
        }
        main.post(() -> beginListening(call));
    }

    @PermissionCallback
    private void micPermissionAnswered(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) main.post(() -> beginListening(call));
        else call.reject("Microphone permission denied", "PERMISSION_DENIED");
    }

    private void beginListening(PluginCall call) {
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            call.reject("No speech recognition service on this phone", "UNAVAILABLE");
            return;
        }
        // One utterance at a time: a new one replaces the old (which ends as cancelled).
        if (listenCall != null) finishListen(null, "CANCELLED");
        stopSpeakingInternal();
        retriedOnline = false;
        listenCall = call;
        if (!requestFocus(true)) {
            // Focus refused (a phone call is active): listening would hear nothing useful.
            finishListen(null, "ERROR_RECOGNIZER_BUSY");
            return;
        }
        startRecognizer(call.getBoolean("preferOffline", false));
    }

    private void startRecognizer(boolean preferOffline) {
        PluginCall call = listenCall;
        if (call == null) return;
        try {
            if (recognizer == null) {
                recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
                recognizer.setRecognitionListener(new Listener());
            }
            String lang = call.getString("lang", "en-US");
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, call.getBoolean("partial", true));
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, Math.max(1, Math.min(5, call.getInt("maxResults", 4))));
            intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
            intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, preferOffline);
            // Learners pause to think; ask for a longer silence before the utterance ends (many engines ignore it).
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
            recognizer.startListening(intent);
            notifyListeners("micState", micState(true));
        } catch (Exception e) {
            finishListen(null, "ERROR_CLIENT");
        }
    }

    @PluginMethod
    public void stopListening(PluginCall call) {
        main.post(() -> {
            if (recognizer != null && listenCall != null) recognizer.stopListening();
            call.resolve();
        });
    }

    @PluginMethod
    public void cancelListening(PluginCall call) {
        main.post(() -> {
            cancelListeningInternal();
            call.resolve();
        });
    }

    private void cancelListeningInternal() {
        if (listenCall == null) return;
        if (recognizer != null) {
            try { recognizer.cancel(); } catch (Exception ignored) { }
        }
        finishListen(null, "CANCELLED");
    }

    /** Resolves (result != null) or rejects (code) the open listen call, turns the mic indicator off, drops focus. */
    private void finishListen(JSObject result, String code) {
        PluginCall call = listenCall;
        listenCall = null;
        notifyListeners("micState", micState(false));
        abandonFocus();
        if (call == null) return;
        if (result != null) call.resolve(result);
        else call.reject(code, code);
    }

    private class Listener implements RecognitionListener {
        @Override public void onReadyForSpeech(Bundle params) { }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float rmsdB) { }
        @Override public void onBufferReceived(byte[] buffer) { }
        @Override public void onEndOfSpeech() { notifyListeners("micState", micState(false)); }
        @Override public void onEvent(int eventType, Bundle params) { }

        @Override
        public void onPartialResults(Bundle partial) {
            ArrayList<String> m = partial.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (listenCall == null || m == null || m.isEmpty() || m.get(0) == null || m.get(0).isEmpty()) return;
            JSObject e = new JSObject();
            e.put("text", m.get(0));
            notifyListeners("partial", e);
        }

        @Override
        public void onResults(Bundle results) {
            if (listenCall == null) return;
            ArrayList<String> m = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            float[] c = results.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
            JSArray matches = new JSArray();
            JSArray confidences = new JSArray();
            if (m != null) {
                for (int i = 0; i < m.size(); i++) {
                    matches.put(m.get(i));
                    try { confidences.put(c != null && i < c.length ? (double) c[i] : -1.0); } catch (Exception ignored) { }
                }
            }
            JSObject r = new JSObject();
            r.put("matches", matches);
            r.put("confidences", confidences);
            finishListen(r, null);
        }

        @Override
        public void onError(int error) {
            if (listenCall == null) return;
            // Offline was preferred but this phone has no offline pack for the language: try once online.
            if (!retriedOnline && listenCall.getBoolean("preferOffline", false)
                && (error == 12 || error == 13 || error == SpeechRecognizer.ERROR_SERVER)) {
                retriedOnline = true;
                main.post(() -> startRecognizer(false));
                return;
            }
            // A busy/broken recognizer is rebuilt next time.
            if (error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || error == SpeechRecognizer.ERROR_CLIENT) destroyRecognizer();
            finishListen(null, errorName(error));
        }
    }

    /** SpeechRecognizer error codes by name (numbers for the Android 11+/12+/13+ ones, so any SDK compiles). */
    static String errorName(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "ERROR_NETWORK_TIMEOUT";
            case SpeechRecognizer.ERROR_NETWORK: return "ERROR_NETWORK";
            case SpeechRecognizer.ERROR_AUDIO: return "ERROR_AUDIO";
            case SpeechRecognizer.ERROR_SERVER: return "ERROR_SERVER";
            case SpeechRecognizer.ERROR_CLIENT: return "ERROR_CLIENT";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "ERROR_SPEECH_TIMEOUT";
            case SpeechRecognizer.ERROR_NO_MATCH: return "ERROR_NO_MATCH";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "ERROR_RECOGNIZER_BUSY";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "ERROR_INSUFFICIENT_PERMISSIONS";
            case 10: return "ERROR_TOO_MANY_REQUESTS";
            case 11: return "ERROR_SERVER_DISCONNECTED";
            case 12: return "ERROR_LANGUAGE_NOT_SUPPORTED";
            case 13: return "ERROR_LANGUAGE_UNAVAILABLE";
            case 14: return "ERROR_CANNOT_CHECK_SUPPORT";
            case 15: return "ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS";
            default: return "ERROR_" + code;
        }
    }

    private void destroyRecognizer() {
        if (recognizer == null) return;
        try { recognizer.destroy(); } catch (Exception ignored) { }
        recognizer = null;
    }

    private static JSObject micState(boolean on) {
        JSObject o = new JSObject();
        o.put("on", on);
        return o;
    }

    // =============================================================================================================
    // Text to speech

    /** Runs `then` on the main thread once the TTS engine has started (or failed to). */
    private void withTts(Runnable then) {
        if (ttsState == 1 || ttsState == 2) { then.run(); return; }
        ttsWaiting.add(then);
        if (ttsState == 0) return;
        ttsState = 0;
        try {
            tts = new TextToSpeech(getContext(), status -> main.post(() -> {
                ttsState = status == TextToSpeech.SUCCESS ? 1 : 2;
                if (ttsState == 1) {
                    tts.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build());
                    tts.setOnUtteranceProgressListener(new Progress());
                }
                List<Runnable> run = new ArrayList<>(ttsWaiting);
                ttsWaiting.clear();
                for (Runnable r : run) r.run();
            }));
        } catch (Exception e) {
            ttsState = 2;
            List<Runnable> run = new ArrayList<>(ttsWaiting);
            ttsWaiting.clear();
            for (Runnable r : run) r.run();
        }
        // An engine that never answers must not hang the tutor.
        main.postDelayed(() -> {
            if (ttsState != 0) return;
            ttsState = 2;
            List<Runnable> run = new ArrayList<>(ttsWaiting);
            ttsWaiting.clear();
            for (Runnable r : run) r.run();
        }, 5000);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        final String text = call.getString("text", "");
        if (text == null || text.trim().isEmpty()) {
            JSObject r = new JSObject();
            r.put("status", "done");
            call.resolve(r);
            return;
        }
        main.post(() -> withTts(() -> beginSpeaking(call, text)));
    }

    private void beginSpeaking(PluginCall call, String text) {
        if (ttsState != 1) { call.reject("Text-to-speech is not available", "UNAVAILABLE"); return; }
        if (listenCall != null) cancelListeningInternal();
        stopSpeakingInternal();

        String lang = call.getString("lang", "en-US");
        Locale locale = Locale.forLanguageTag(lang);
        int avail = tts.isLanguageAvailable(locale);
        if (avail < TextToSpeech.LANG_AVAILABLE) {
            // e.g. en-US missing but en-GB installed: any voice of the same language beats silence.
            locale = new Locale(locale.getLanguage());
            avail = tts.isLanguageAvailable(locale);
        }
        if (avail < TextToSpeech.LANG_AVAILABLE) {
            call.reject("No voice for " + lang, avail == TextToSpeech.LANG_MISSING_DATA ? "LANGUAGE_MISSING_DATA" : "LANGUAGE_NOT_SUPPORTED");
            return;
        }
        Voice voice = pickVoice(call.getString("voice"), locale);
        if (voice != null) tts.setVoice(voice);
        else tts.setLanguage(locale);
        tts.setSpeechRate(clamp(call.getFloat("rate", 1f), 0.3f, 2f));
        tts.setPitch(clamp(call.getFloat("pitch", 1f), 0.5f, 2f));

        String id = call.getString("id", "u");
        List<int[]> chunks = chunk(text, TextToSpeech.getMaxSpeechInputLength() - 1);
        speakCall = call;
        speakId = id;
        speakStarted = false;
        chunkOffsets = new int[chunks.size()];
        requestFocus(false);
        for (int i = 0; i < chunks.size(); i++) {
            int[] c = chunks.get(i);
            chunkOffsets[i] = c[0];
            Bundle params = new Bundle();
            String uid = id + "#" + i;
            int res = tts.speak(text.substring(c[0], c[1]), i == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, params, uid);
            if (res != TextToSpeech.SUCCESS) { finishSpeak("error"); return; }
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> {
            stopSpeakingInternal();
            call.resolve();
        });
    }

    private void stopSpeakingInternal() {
        if (speakCall == null) return;
        try { if (tts != null) tts.stop(); } catch (Exception ignored) { }
        finishSpeak("stopped");
    }

    private void finishSpeak(String status) {
        PluginCall call = speakCall;
        speakCall = null;
        speakId = null;
        abandonFocus();
        if (call == null) return;
        JSObject r = new JSObject();
        r.put("status", status);
        call.resolve(r);
    }

    /** Index of the chunk an utterance id belongs to, or -1 when it is not the current utterance. */
    private int chunkOf(String uid) {
        if (speakId == null || uid == null || !uid.startsWith(speakId + "#")) return -1;
        try { return Integer.parseInt(uid.substring(speakId.length() + 1)); } catch (NumberFormatException e) { return -1; }
    }

    private class Progress extends UtteranceProgressListener {
        @Override
        public void onStart(String uid) {
            main.post(() -> {
                if (chunkOf(uid) < 0 || speakStarted) return;
                speakStarted = true;
                JSObject e = new JSObject();
                e.put("id", speakId);
                notifyListeners("ttsStart", e);
            });
        }

        @Override
        public void onRangeStart(String uid, int start, int end, int frame) {
            main.post(() -> {
                int k = chunkOf(uid);
                if (k < 0) return;
                JSObject e = new JSObject();
                e.put("id", speakId);
                e.put("start", chunkOffsets[k] + start);
                e.put("end", chunkOffsets[k] + end);
                notifyListeners("ttsRange", e);
            });
        }

        @Override
        public void onDone(String uid) {
            main.post(() -> { if (chunkOf(uid) == chunkOffsets.length - 1) finishSpeak("done"); });
        }

        @Override
        public void onStop(String uid, boolean interrupted) {
            main.post(() -> { if (chunkOf(uid) >= 0) finishSpeak("stopped"); });
        }

        @Override
        @Deprecated
        public void onError(String uid) {
            main.post(() -> { if (chunkOf(uid) >= 0) finishSpeak("error"); });
        }

        @Override
        public void onError(String uid, int errorCode) {
            main.post(() -> { if (chunkOf(uid) >= 0) finishSpeak("error"); });
        }
    }

    /** The named voice when it exists, else the best installed offline voice of the locale (the same one every time). */
    private Voice pickVoice(String name, Locale locale) {
        List<Voice> all = voicesFor(locale.toLanguageTag());
        if (name != null) for (Voice v : all) if (v.getName().equals(name) && !notInstalled(v)) return v;
        Voice best = null;
        for (Voice v : all) {
            if (notInstalled(v) || !sameLocale(v.getLocale(), locale)) continue;
            if (best == null || better(v, best)) best = v;
        }
        return best;
    }

    private static boolean sameLocale(Locale a, Locale b) {
        if (!a.getLanguage().equals(b.getLanguage())) return false;
        return b.getCountry().isEmpty() || a.getCountry().equals(b.getCountry());
    }

    /** Offline first (no network latency mid-sentence), then quality, then latency, then name (stable). */
    private static boolean better(Voice a, Voice b) {
        if (a.isNetworkConnectionRequired() != b.isNetworkConnectionRequired()) return !a.isNetworkConnectionRequired();
        if (a.getQuality() != b.getQuality()) return a.getQuality() > b.getQuality();
        if (a.getLatency() != b.getLatency()) return a.getLatency() < b.getLatency();
        return a.getName().compareTo(b.getName()) < 0;
    }

    private List<Voice> voicesFor(String lang) {
        List<Voice> out = new ArrayList<>();
        Set<Voice> voices = null;
        try { voices = tts.getVoices(); } catch (Exception ignored) { }
        if (voices == null) return out;
        String want = lang == null ? null : Locale.forLanguageTag(lang).getLanguage();
        for (Voice v : voices) if (want == null || v.getLocale().getLanguage().equals(want)) out.add(v);
        return out;
    }

    private static boolean notInstalled(Voice v) {
        Set<String> f = v.getFeatures();
        return f != null && f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED);
    }

    private static String ttsLanguageState(int code) {
        if (code >= TextToSpeech.LANG_AVAILABLE) return "available";
        if (code == TextToSpeech.LANG_MISSING_DATA) return "missing-data";
        return "not-supported";
    }

    /** Splits text into [start, end) pieces no longer than max, at a sentence end or space where possible. */
    static List<int[]> chunk(String text, int max) {
        List<int[]> out = new ArrayList<>();
        int at = 0, n = text.length();
        if (max < 1) max = 1;
        while (n - at > max) {
            int cut = -1;
            for (int i = at + max; i > at + max / 2; i--) {
                char c = text.charAt(i - 1);
                if (c == '.' || c == '!' || c == '?' || c == '\n') { cut = i; break; }
            }
            if (cut < 0) cut = text.lastIndexOf(' ', at + max);
            if (cut <= at) cut = at + max;
            out.add(new int[] { at, cut });
            at = cut;
        }
        out.add(new int[] { at, n });
        return out;
    }

    private static float clamp(Float v, float lo, float hi) {
        float x = v == null ? 1f : v;
        return Math.max(lo, Math.min(hi, x));
    }

    // =============================================================================================================
    // Audio focus and lifecycle

    private final AudioManager.OnAudioFocusChangeListener focusListener = change -> main.post(() -> {
        boolean lost = change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT
            || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK;
        // While Barfi talks: speech under ducking is hard to follow for a learner, and a call must never hear Barfi,
        // so stop and let the page show "tap to continue". While listening the focus only pauses other audio: the
        // recognition service may take focus itself, and a call ends the recognizer with its own error anyway.
        if (lost && speakCall != null) interrupt("focus");
    });

    /** Exclusive focus while listening (music pauses), "may duck" while speaking. False when refused. */
    private boolean requestFocus(boolean listening) {
        if (audio == null) return true;
        abandonFocus();
        focusRequest = new AudioFocusRequest.Builder(listening
                ? AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE
                : AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(listening ? AudioAttributes.USAGE_ASSISTANT : AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build())
            .setWillPauseWhenDucked(true)
            .setOnAudioFocusChangeListener(focusListener, main)
            .build();
        return audio.requestAudioFocus(focusRequest) != AudioManager.AUDIOFOCUS_REQUEST_FAILED;
    }

    private void abandonFocus() {
        if (audio == null || focusRequest == null) return;
        audio.abandonAudioFocusRequest(focusRequest);
        focusRequest = null;
    }

    /** Stops the mic and the voice, if either is on, and tells the page why. */
    private void interrupt(String reason) {
        boolean active = listenCall != null || speakCall != null;
        if (listenCall != null) {
            if (recognizer != null) {
                try { recognizer.cancel(); } catch (Exception ignored) { }
            }
            finishListen(null, "INTERRUPTED");
        }
        stopSpeakingInternal();
        if (!active) return;
        JSObject e = new JSObject();
        e.put("reason", reason);
        notifyListeners("interrupted", e);
    }

    @Override
    protected void handleOnStop() {
        // The app went to the background (home button, screen off, another app): the mic must not stay on.
        main.post(() -> {
            interrupt("background");
            destroyRecognizer();
        });
        super.handleOnStop();
    }

    @Override
    protected void handleOnStart() {
        super.handleOnStart();
        main.post(() -> notifyListeners("resumed", new JSObject()));
    }

    @Override
    protected void handleOnDestroy() {
        main.post(() -> {
            interrupt("destroy");
            destroyRecognizer();
            if (tts != null) {
                try { tts.shutdown(); } catch (Exception ignored) { }
                tts = null;
                ttsState = -1;
            }
        });
        super.handleOnDestroy();
    }
}
