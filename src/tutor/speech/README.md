# src/tutor/speech: shared cross-platform audio layer (Agent 3)

Entry: `import { selectSpeech } from "./speech"`. Providers, prices and the cloud endpoint contract:
`docs/tutor-speech-providers.md`.

```ts
const stack = await selectSpeech({ native: isNative(), cloudAvailable: status.tts, api: httpTutor, token: () => active?.token ?? null });
// stack.recognition  SpeechRecognitionService: web | android | typed fallback (stack.inputMode "voice" | "typed")
// stack.typed        TypedInput: always there; stack.typed.submit(text) completes a waiting turn
// stack.voice        TutorVoice: cloud -> device fallback, .replay(opts), .lastEngine
// stack.voiceMode    "cloud" | "device" | "none" (none: transcript only)
// stack.controls     mute (audioControls.setMuted), persisted
// stack.playback     HtmlAudioPlayback: call .unlock() in the session-start tap (iOS); also call unlockWebSpeech()
```

| File | What |
|---|---|
| `env.ts` | capability detection (recognition, synthesis, getUserMedia, permissions API, https, Android WebView, iOS, desktop Chromium) |
| `permission.ts` | `requestMicrophone()` → `{ok, state}` with states granted/prompt/denied/no-device/busy/insecure/unsupported; `watchMicPermission` |
| `recognition.ts` | Web Speech STT: interim results, silence end-pointing, auto-restart, network retry, timeouts, error mapping |
| `voices.ts` | best-English-voice scoring, saved voice (`barfi.tutor.voice`), late voice list |
| `synthesis.ts` | speechSynthesis TTS: sentence chunks, boundary → lip sync, Chrome 15-s workaround, watchdog, rate clamp |
| `audio.ts` | `HtmlAudioPlayback` (AudioPlaybackService) with replay, mute, iOS unlock |
| `cloud.ts` | cloud voice client + contract proposal (`visemes` extension), defensive parsing, cached replay |
| `visemeMaps.ts` | Azure viseme IDs / Polly speech marks / ElevenLabs alignment → tutor visemes & word times (pure, server-usable) |
| `typed.ts` | typed-input fallback with the same `listen()` flow |
| `select.ts` | platform selector + cloud→device fallback + replay |
| `controls.ts` | shared mute |
| `testFakes.ts` | Web Speech / audio fakes for tests (not used by app code) |

Rules kept: the microphone is on only inside `listen()`; one listening session at a time; no audio is stored or sent
to Barfi's server; every engine drives the `LipSyncService` (`begin` at audio start, `word`/`setWords`/`setTimeline`,
`end`).
