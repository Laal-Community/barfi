# Barfi voice tutor — test plan (QA, Agent 8)

Branch `feat/voice-tutor-qa` → PR into `feat/voice-tutor`. Scope: the integrated tutor in the Super Barfi tab on the
website and in the Android APK, plus a regression smoke of existing Barfi flows. Spec: the owner's "Build Barfi's AI
Voice Tutor" brief (§12 Testing) and the multi-agent allocation (Agent 8). Interfaces under test:
`src/tutor/types.ts`, `api/_lib/tutor/contract.ts`, `api/tutor.ts`, `docs/tutor-architecture.md`.

**Rule:** nothing is reported as working unless a test in this plan ran and passed on the named platform. Anything
not run is listed as *unverified* with the reason. HesabPay/payment code is out of scope and never touched.

## 1. Environments

| Id | Platform | How | Real speech? | Status here |
|---|---|---|---|---|
| W-D | Chrome desktop 1366×900 | Playwright Chromium (headless shell 161, Linux arm64), SwiftShader WebGL | No: speech APIs faked (fixtures/fakeSpeech.js); Chrome fake mic device | automated |
| W-M | Mobile Chrome (Pixel 7 emulation 412×915, touch, DPR 2.6) | same, device emulation | No (faked) | automated |
| W-S | Safari on iPhone | needs a real iPhone / macOS WebKit | — | **unverifiable here** (no WebKit on this host; manual checklist §6) |
| W-F | Firefox (no SpeechRecognition) | emulated by removing the API (`noRecognition`) | — | automated (emulated) |
| A-B | Android APK build | `npm run android:apk` / gradle `assembleRelease` with the release signing env | — | automated build + size |
| A-E | Android emulator | needs `/dev/kvm` | — | **not possible here**: no KVM in this sandbox (checked), so no install/run |
| A-D | Real Android phone | manual checklist §7 | yes | **owner/tester to run** |
| API | `api/tutor.ts` handler | vitest with the LLM faked at `fetch` (`tests/api/tutor-handler.test.ts`) | — | automated |
| LIVE | `api/tutor.ts` + real Gonka | `tests/e2e/server/api-server.mjs` + `tests/e2e/live/` (3 LLM calls, Gonka free tier is 6 req/min) | — | automated, opt-in `PW_LIVE=1` |

Speech in headless Chrome: real recognition (Google's servers) and real voices do not exist there. The fakes replace
only the browser APIs (`webkitSpeechRecognition`, `speechSynthesis`) and keep Chrome's real `getUserMedia` (fake
device), so the tutor's own code (`src/tutor/speech/web.ts`, lip sync, state machine, timer, UI) runs unmodified.
Real STT/TTS quality, latency and audio focus can only be verified on real devices (§6, §7).

## 2. Test hooks the tutor UI must expose

The e2e suite finds the tutor by `data-testid` (requested from the lead / Agent 5; the suite skips the tutor tests
while the Super tab still shows the coming-soon card):

| testid | element | extra |
|---|---|---|
| `tutor-screen` | tutor root | `data-phase` = machine phase (`idle starting speaking ready listening thinking ending review error`) |
| `tutor-level-beginner/intermediate/advanced`, `tutor-start` | level choice, start | |
| `tutor-timer`, `tutor-progress` | countdown `m:ss` (Latin or Persian digits), progress | |
| `tutor-mic`, `tutor-mic-on`, `tutor-stop` | mic button, visible "mic on" indicator, stop listening | |
| `tutor-mute`, `tutor-replay` | mute Barfi, replay last line | |
| `tutor-transcript`, `tutor-text`, `tutor-send` | transcript, typed input, send | |
| `tutor-explain` | ask for a Dari/Pashto explanation | |
| `tutor-end`, `tutor-end-confirm` | end early (+ optional confirm) | |
| `tutor-stage` | 3D stage | `data-renderer="webgl"/"fallback"`, `data-viseme` (current viseme) while speaking |
| `tutor-review` | session-complete screen | |
| `tutor-error`, `tutor-retry`, `tutor-offline`, `tutor-unconfigured`, `tutor-problem`, `tutor-hear-problem`, `tutor-mic-denied` | error states | any one of these may be used |

## 3. Automated suites (what each proves)

Run: `cd tests/e2e && npm ci && npx playwright install chromium` (Debian/Ubuntu also `sudo npx playwright install-deps chromium`),
build `env -u VITE_SUPABASE_URL -u VITE_SUPABASE_ANON_KEY npx vite build --mode e2e --outDir dist-e2e` at the repo root, then
`npx playwright test` (or `PW_BUILD=1 npx playwright test` to build first). API tests: `npm test` at the root (they live in
`tests/api/`). The local-only build has no Supabase keys, so the app opens without the sign-in gate; a learner who
finished onboarding is seeded into localStorage.

### 3.1 Regression smoke — `tests/e2e/smoke/regression.e2e.ts` (W-D, W-M)
1. Home: path renders with a current node; all five tabs present; no console errors.
2. Lesson: tap current node → popover under the node and inside the viewport → start → lesson step with progress bar → quit → back on path.
3. Practice, community, profile tabs open without the error boundary.
4. Super Barfi tab opens (tutor or coming-soon); leaving it leaves no mic track or voice running.
5. Reload keeps progress.

### 3.2 Session — `tests/e2e/tutor/session.e2e.ts`
- Happy path: start (exactly one `start` call) → Barfi's opening line is spoken via speechSynthesis → `ready` with ≈5:00 →
  tap mic → "mic on" visible → recognised text is sent as `turn.text` with history and token → correction shown →
  mic indicator gone → end early → review shows corrections, vocabulary, score, next practice → mic off, voice off,
  zero live mic tracks, **never mic-on while speaking** (sampled every 50 ms), result kept locally.
- Duplicate sessions: double-tap start → one `start`; a second tab while a session runs → no second `start`.
- Dari explanation: `explainIn: "fa"` reaches the server and the Persian text is shown.
- Typing instead of speaking.
- Mute (no new speech, text still shown) and replay (last line spoken again).
- Speech edge cases: nothing heard → back to `ready`, retry works; recognition network error → message + retry; stop
  button turns the mic off within 1 s.
- Mic denied → explanation, no crash, no turn; no SpeechRecognition (Firefox-like) → typing offered, no dead mic;
  no speechSynthesis → lines still shown as text, session continues.

### 3.3 Timer — `tests/e2e/tutor/timer.e2e.ts` (Playwright `page.clock`, mock server clock moved in step)
- Accuracy 5:00 → 4:00 → 2:00 (±3 s).
- Background / screen sleep: `clock.pauseAt(+2 min)` jumps the wall clock **without running any timers** (what a sleeping
  phone does); on return the timer must read ≈3:00. An interval-counted timer fails this.
- Backgrounding (`visibilitychange` hidden) stops the microphone.
- Time up: ends by itself while the learner is mid-utterance; mic, voice and tracks stop; review shows; no further turns.
- Refresh mid-session: resumes the same session (same token, no second `start`), timer ≈3:30.
- Refresh after the deadline: finalised as interrupted/completed, no turns, no new session.
- Server 410 `session-over` on a turn: graceful end + review.
- Device clock 2 h wrong: timer still 5:00 and ends on the server's deadline.

### 3.4 Network — `tests/e2e/tutor/network.e2e.ts`
Offline before start (message, no `start` call, works after reconnect); offline mid-turn (turn kept, history kept,
next turn after reconnect carries the full history); 429 busy; 503 not configured (no dead start button); start 502 →
retry; review 502 → review still built from the session's notes.

### 3.5 Stage and lip sync — `tests/e2e/tutor/stage.e2e.ts`
WebGL canvas renders and draws; while Barfi speaks `data-viseme` takes ≥3 distinct non-silent values driven by word
boundaries and returns to `sil`; rendering stops (≤2 draw calls in 1.5 s) when the page is hidden and after leaving the
Super tab; with WebGL disabled the still portrait shows and a session still runs.

### 3.6 Performance — `tests/e2e/perf/tutor-perf.e2e.ts`
FPS by rAF sampling (mean and 95th-percentile frame) idle and speaking, at 1× and 4× CPU throttle (CDP); long tasks;
JS heap; DOM nodes; total KB downloaded and the 8 biggest files. Output `results/perf-<project>.json`. SwiftShader is a
software renderer, so the FPS here is a floor; pass bar: ≥15 fps idle, ≥12 fps speaking unthrottled.

### 3.7 API handler — `tests/api/tutor-handler.test.ts` (vitest)
GET configured + clock, key never echoed; start → exactly 300 000 ms deadline; turn OK; turn at +14 s grace OK, at +16 s
410; review allowed for 10 min; tampered/forged tokens 400/401 **without an LLM call**; client `secondsLeft` cannot
extend time; validation (bad JSON, array body, empty, 5 000-char text 413, unknown action, PUT 405); guest start
limit 4/h; LLM 429 → `busy`, LLM 500 → 502 without the key; non-JSON/`<think>` model output; CORS allow-list.

### 3.8 Live AI — `tests/e2e/live/tutor-live.e2e.ts` (opt-in)
Real `api/tutor.ts` + Gonka: start (English line, ≤45 words, 5-min deadline), one turn with two obvious mistakes and
`explainIn: "fa"` (correction mentions went/ate, Persian explanation, ≤60 words), review (all fields, score 0–100),
forged token refused. Latency of each call is printed.

## 4. Build checks (run on the integrated branch)
`npm ci`, `npm run typecheck`, `npm test`, lint (if the repo has a linter; it has none today), `npm run build`, bundle
size of the tutor chunks, secret scan of `dist/` and the APK (`GONKA`, `sk-`, `AIza`, `service_role`, the session
secret), `npm run build:android` + `./gradlew assembleRelease` with the release signing env, APK size (owner cap
≈35 MB), `RECORD_AUDIO` in the merged manifest, the BarfiVoice plugin classes in the dex, `aapt dump badging`.

## 5. Cross-platform parity table (filled in by the run; see the QA report)

| Feature | Website (W-D/W-M) | Android APK |
|---|---|---|
| AI conversation | e2e (mock) + LIVE API | build only; same JS bundle; runtime unverified without a device |
| Speech recognition | faked API path; real Chrome STT manual | native plugin; device only |
| Natural voice output | faked API path; real voices manual | Android TTS; device only |
| 3D mascot | SwiftShader e2e | device only |
| Lip sync | viseme timeline e2e | `onRangeStart` boundaries; device only |
| Five-minute timer | fake-clock e2e | same code; background/kill needs a device |
| Session summaries | e2e | same code |
| Progress tracking | local e2e; Supabase RLS: SQL review | same |
| Mic permissions | browser permission (granted/denied) e2e | `RECORD_AUDIO` runtime prompt; device only |
| Audio interruptions | visibility/hidden e2e | audio focus/calls; device only |

## 6. Manual checklist — Safari on iPhone (not runnable here)
1. Open the site in Safari, sign in, Super tab → tutor renders (3D or still).
2. Tap mic → iOS mic prompt appears only then; allow; speak "I goes to school" → text appears; correction spoken.
3. Deny the mic once (Settings → Safari → Microphone) → clear message and typing offered.
4. Voice: an English voice is used; first line plays after a tap (autoplay policy); mute/replay work.
5. Lock the screen 1 min mid-session → unlock → timer shows the right time, mic is off.
6. Switch to another app during Barfi's line → voice stops; back → session continues.
7. Let the timer run out → review screen; reload → result is in history.
8. Airplane mode mid-turn → message; back online → next turn works.

## 7. Manual checklist — Android phone (not runnable here; no KVM, no device)
1. Install the APK; Super tab → tutor; first mic tap shows the Android `RECORD_AUDIO` dialog (not before).
2. "Don't allow" → message with a way to open settings; allow → speak → text appears (SpeechRecognizer) → reply spoken by Android TTS with lip sync.
3. Incoming call / another app playing audio during Barfi's line → Barfi stops (audio focus); after → continues.
4. Home button mid-session, wait 2 min, reopen → timer correct, mic off while away.
5. Swipe the app away, reopen after the deadline → session finalised as interrupted.
6. Screen off 1 min → on → timer correct.
7. 3D runs smoothly on a mid-range phone (≥30 fps visually); battery/heat reasonable over 5 min.
8. No network → clear message; reconnect → continues.
9. Tablet layout (landscape/portrait).

## 8. Bug reporting
Bugs go into the QA report as a checklist (severity, platform, steps, expected/actual, test that shows it) and as
comments on the lead's PR into `feat/voice-tutor`.
