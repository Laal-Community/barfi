# Hand-off: Barfi AI Voice Tutor (Super Barfi tab)

Keep this file current after every integration step. Anyone (another account, another developer) can resume from it.
Last update: 2026-12-25 11:25 Asia/Kabul (lead/integrator).

## Where things are

* Integration branch: **`feat/voice-tutor`** → draft PR **#102** into `main` (never merge without the owner).
* Architecture + team contract: `docs/tutor-architecture.md`. Interfaces: `src/tutor/types.ts`,
  `api/_lib/tutor/contract.ts`. Backend details: `docs/tutor-backend.md`. Speech providers research:
  `docs/tutor-speech-providers.md`. QA plan: `docs/tutor-test-plan.md`.
* Owner's full spec: "Build Barfi's AI Voice Tutor — Full Website + Android APK Implementation" (14 sections).

| PR / branch | Area | State |
|---|---|---|
| #102 `feat/voice-tutor` | lead: contract, Super Barfi UI, session state machine, timer, integration | open (draft) |
| #104 `feat/voice-tutor-android` | BarfiVoice native plugin (SpeechRecognizer + TextToSpeech onRangeStart, RECORD_AUDIO, audio focus, background stop) | merged into feat/voice-tutor |
| #105 `feat/voice-tutor-speech` | web STT/TTS, mic permission, audio playback, cloud voice client, selectSpeech() | merged |
| #106 `feat/voice-tutor-qa` | test plan, Playwright e2e (tests/e2e), api handler tests | merged (phase 1); phase 2 pending |
| #107 `feat/voice-tutor-backend` | api/tutor.ts, LLM chain (Groq → Cloudflare → Gonka → Gemini), api/stt.ts (Groq Whisper), migration 0019, progress service | merged |
| #108 `feat/voice-tutor-3d` | tutor 3D stage: viseme lip sync (drawn mouth atlas + jaw/lip morphs), blinks, expressions, still fallback | merged |

## Done on feat/voice-tutor

* Super Barfi tab (nav tab id `teacher`, badge «سوپر») shows the tutor (`src/tutor/ui/SuperBarfi.tsx`, flag
  `VOICE_TUTOR_ENABLED` in `src/lib/config.ts`). Home: level, privacy note, keep-transcript choice, history.
* Session: server-stamped 5-minute clock (`timer.ts`), state machine (`machine.ts`), controller (`ui/useTutor.ts`),
  live screen (`ui/TutorSession.tsx`), review screen (`ui/TutorReview.tsx`), fa/ps strings `src/i18n/tutor.ts`
  (Pashto flagged for native review). Resume after reload, one session at a time, stop mic/voice on background.
* 3D Barfi with lip sync: `src/tutor/stage/*` via `ui/TutorAvatar.tsx` (data-testid `tutor-stage`, data-renderer,
  data-viseme).
* Cloud voice: `api/_lib/tts.ts` (Google / Azure / ElevenLabs). ElevenLabs speaks Dari/Pashto (eleven_v4_turbo),
  `/with-timestamps` for lip sync, cache, rests 1 h when quota is used up (device voice then).
* Pronunciation layer for Dari/Pashto cloud TTS: `api/_lib/tts/pronunciation.ts` + owner-editable
  `api/_lib/tts/pronunciation.json` (final vowel-marker ه → zabar, real-/h/ exceptions, بَرفی override).
* Offline-asset check ignores the SEO lessons' teaching example host `barfi.af` (Android CI was failing on main too).

## Status 2026-12-25 11:25 (PRs #104–#108 all merged into feat/voice-tutor)

* **explainTts**: the LLM returns `explainTts` (same Dari/Pashto text + short vowels, Barfi as بَرفی) used only for the
  voice; the screen shows `explain`. If it differs in words from `explain` the server drops it (issue "explainTts differed").
* **ElevenLabs explanation voice**: Barfi reads Dari/Pashto explanation lines with ElevenLabs (`eleven_v4_turbo`,
  `/with-timestamps` → lip sync on the real audio); English stays on the device voice unless `TUTOR_TTS_PROVIDER=elevenlabs`.
  No cloud voice for that language → explanation is screen-only.
* **Pronunciation layer**: `api/_lib/tts/pronunciation.ts` + owner-editable `pronunciation.json` (overrides, keepFinalHeh,
  final vowel-marker ه → zabar). Voice review sheet: `scripts/tts-review.mts` + `scripts/tts-review-phrases.json`
  (60 phrases, 1,708 chars) → `docs/tts-review/manifest.json` (audio/ not committed). Owner sheet built:
  Barfi-Voice-Review.zip (60 numbered mp3) + Barfi-Voice-Review.xlsx (No., Language, Text shown, Text sent to TTS, File,
  OK?, Fix) — waiting for owner's marks.
* **testids**: plan §2 hooks are on the screens (tutor-screen/data-phase, level-*, start/retry, timer, progress, mic/stop,
  mic-on, mute, replay, transcript, text, send, explain, end, end-confirm, stage, review, offline/unconfigured/error/
  mic-denied). QA harness commit 25cda26 cherry-picked (class-name fallbacks).
* **Cloudflare token env name**: `CF_API_TOKEN` (with `CF_ACCOUNT_ID`, optional `CF_MODEL`).
* **Fixes today**: review prompt now names the learner's language (two models wrote a Dari review in Pashto);
  3D avatar sized to the stage height (on desktop the square canvas covered the line and the mic button — real bug,
  found by e2e; 187c612).
* **APK**: release APK from CI (Android debug APK workflow, release=true, run 51742875375) of 187c612 (includes the stage CSS fix), signed locally with the Barfi key:
  0.19.0 / versionCode 1900 (same as the v0.19.0 release — bump before any real release), 31.4 MB (cap 35),
  RECORD_AUDIO in manifest, BarfiVoice in dex, signer 68:77:0A…80:E5. Sandbox path
  /workspace/work/apk/barfi-voice-tutor-preview.apk, sha256 c54bb85cdbdf6cd5248c536353b0d703e241ff2b8c971c58682b6e1833ae17bd.
  Not published (no preview-release practice).
  Biggest parts: 3D faces 8.6 MB, Pyodide 6 MB, dex 3.1 MB, 5 character GLBs ~4 MB.
* **Tests**: typecheck OK; web build OK; `npm test` 3929/3933 locally — the 4 failures are 5 s timeouts in
  src/lib/derived.test.ts and lib.test.ts (pass with --testTimeout=120000; CI full suite green). dist secret scan clean.
* **Live LLM (2026-12-25, 3 turns + 1 review each)**: Groq gpt-oss-20b ~0.35–0.5 s, OK English, weak Pashto
  (wrong word in one explanation); Cloudflare llama-3.3-70b ~2.5–3.2 s turns / 4.7 s review, weakest (wrong Pashto
  meaning, a Chinese word in a review, a turn without a question); GonkaBroker DeepSeek-V4-Flash 5–11 s turns, 36 s
  review, best quality; Gonka.gg same model: 28 s or timeouts (queue) — unreliable today.
* **e2e**: earlier run was slowed by a stale QA-worktree Playwright run sharing port 4317 (killed). Fresh run in progress.

## Update 2026-12-25 (Mixamo body clips + Aura English voice)

- **Body clips**: 6 Mixamo clips (Y Bot, FBX Without Skin, 30 fps; Mixamo names: Talking, Talking (2nd variant),
  Head Nod Yes, Thinking, Happy Hand Gesture, Breathing Idle) retargeted onto Barfi's rig in headless Blender and
  added to `public/3d/barfi.glb` as `talk_1`, `talk_2`, `listen_1`, `think_1`, `happy_1`, `idle_2` (the old
  procedural `think_1`/`idle_2` were replaced; `think_2/3`, `idle_1/3` stay). Mesh, skin and textures are untouched
  (no morph targets); only animations were merged in, meshopt kept, rotations int16. barfi.glb 1.36 MB -> 1.51 MB.
  Pipeline (sandbox, not in repo): `/workspace/work/3d/blender/retarget_mixamo.py` (world-space retarget with a
  per-bone rest-direction correction, hips vertical only = in place, tail/ears copied from idle_1) ->
  `merge_anims.mjs` (copies clips into the original GLB by node name) ; `decode_meshopt.mjs` for Blender import.
- **Stage**: `loopFor(state, look)` in `faceRig.ts`: speaking -> `talk_*`, listening -> `listen_*`, thinking ->
  `think_*`, else the look's loop; 0.3 s crossfades (`CLIP_FADE_S`). State changes with the same face now also swap
  the body loop. `happy` look's entrance is now `happy_1` (was cheer). Painted visemes and blinks unchanged.
- **English voice**: Cloudflare Workers AI Deepgram Aura (`@cf/deepgram/aura-2-en`, speaker `asteria`) is the
  default English provider whenever `CF_ACCOUNT_ID` + `CF_API_TOKEN` are set and `TUTOR_TTS_PROVIDER` is EMPTY or
  `aura` (if Vercel has `TUTOR_TTS_PROVIDER=elevenlabs`, clear it or set `aura`). Aura gives no timings, so word
  starts are estimated from the text and the MP3's real duration. On Aura failure -> ElevenLabs (en) -> device voice.
  Optional env: `CF_TTS_MODEL`, `CF_TTS_SPEAKER`. Speaking rate is not applied for Aura. Dari/Pashto unchanged
  (ElevenLabs). Samples: `/workspace/work/tts-review/en-aura.mp3`, `en-aura-luna.mp3`, `en-eleven.mp3`.

## Left to do

1. e2e desktop + mobile results on 187c612 → comment on PR #102 (known: perf FPS floor in SwiftShader; desktop
   path popover offset is an existing non-tutor bug).
2. Owner: mark the voice review sheet; fix rows go into `pronunciation.json`.
3. Owner: run `supabase/migrations/0019_tutor_sessions.sql`; set Vercel env (names below).
4. Real-device test of the APK (mic, SpeechRecognizer, TTS, lip sync, audio focus): not done by us.
5. Native Pashto check of strings and pronunciation rules. Consider dropping Cloudflare lower in the chain for Dari/Pashto.

## Build / test

```sh
npm ci
npm run typecheck
npx vitest run src/tutor api tests/api        # tutor + server tests (fast)
npm test                                      # whole suite (slow on 2 CPUs: run detached, e.g. setsid nohup npx vitest run > log &)
npm run build                                 # web
npm run build:android && (cd android && ./gradlew assembleDebug)   # APK (CI does this: .github/workflows/android-debug.yml)
cd tests/e2e && npm ci && PW_BUILD=1 ./run-bg.sh /tmp/e2e.log      # Playwright e2e
node scripts/tutor-shots.cjs                  # phone screenshots against `vite preview` (mocks /api/tutor in the browser)
```
Signing: `docs/RELEASING.md` (keystore never in the repo).

## Vercel environment variable NAMES (values are set by the owner, never committed)

LLM: `TUTOR_PROVIDERS` / `TUTOR_LLM_PROVIDER`, `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_STT_MODEL`, `CF_ACCOUNT_ID`, `CF_API_TOKEN`,
`CF_MODEL`, `GONKA_API_KEY`, `GONKA_BASE_URL`, `GONKA_MODEL`, `GONKA2_API_KEY`, `GONKA2_BASE_URL`, `GONKA2_MODEL`,
`GEMINI_API_KEY`, `GEMINI_MODEL`. Session: `TUTOR_SESSION_SECRET`, `TUTOR_REQUIRE_SIGNIN`, `TUTOR_ALLOWED_ORIGINS`.
Supabase (server): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`. Voice: `TUTOR_TTS_PROVIDER`,
`ELEVENLABS_API_KEY`, `ELEVENLABS_ENABLED`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL`, `GOOGLE_TTS_API_KEY`, `GOOGLE_TTS_VOICE`,
`AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `AZURE_TTS_VOICE`, `CF_TTS_MODEL`, `CF_TTS_SPEAKER` (Aura; uses `CF_ACCOUNT_ID`/`CF_API_TOKEN`). App (optional): `VITE_TUTOR_URL`.

## Provider accounts that exist (names only)

Groq, Cloudflare Workers AI, Gonka (broker), Google Gemini (AI Studio), ElevenLabs (free plan), Supabase, Vercel.

## Known bugs / caveats

* Existing, not tutor: on desktop 1366 px the learning-path node popover opens ~345 px right of its node (Popover in
  `src/screens/Shell.tsx`). Not touched (unrelated screen).
* Real microphone / device speech recognition / TTS / lip sync on a physical Android phone: not tested by us.
* Barfi's GLB had no facial rig; the 3D agent added mouth atlas + morphs (see `art3d/tutor/`). Blender polish of a
  real jaw/lip rig would still improve it.
* Pashto strings and the pronunciation rules need a native-speaker check.

## Update 2026-12-25 21:50 (natural, person-like conversation)

- Owner asked that the tutor feel "like someone is speaking to him". `api/_lib/tutor/prompts.ts` system prompt rewritten
  as a friend on a voice call: 1–2 short spoken sentences, react to a real detail of what the learner said, then ONE
  follow-up question that grows out of it; stay on the learner's thread (topic list only when it runs dry); contractions
  and small reactions; Barfi shares a tiny bit about itself; corrections as casual recasts (still filled in `correction`);
  misheard lines → "Sorry, did you say …?" instead of guessing. Intro is a short phone-style hello.
- Turn prompt now names Barfi's last question so the model reacts to the learner's answer to it.
- `schemas.ts` `oneQuestion()`: a reply keeps only its last question. `levels.ts` word caps 32/42/50 → 24/32/40.
- Revert: `git revert` this commit (prompt/levels/schemas only; no API, UI or contract change).

## Text Barfi (Super Barfi tabs, Dec 2026)

- Super Barfi opens with two tabs: **Call Barfi** (the voice tutor, unchanged) and **Text Barfi** (a text chat). The
  running voice call shows full-screen without the tabs. Last tab and chat language are remembered (`barfi-super-ui`).
- Text Barfi: `src/tutor/ui/TextBarfi.tsx`, client `src/tutor/chat.ts`, server `api/tutor.ts` action `chat` with
  `api/_lib/tutor/chat.ts` (prompt, validation, reply cleaning). Answer language picker: Dari / Pashto / English
  (default = app language). Same provider chain as the tutor. No session, token or time limit; only per-IP limits
  (`limits.ip` + `limits.chat` 30 per 10 min). Client sends the last 10 messages; a question is at most 800 characters.
- Privacy (owner rule): the chat is kept on the device only (`barfi-text-chat`, last 100 messages) with a clear
  button; never sent to Supabase; the server logs only `chat: <provider> <error kind>`, never text. Voice calls still
  save nothing.
- Answers render as React text (bold and simple list lines only), never as HTML.

## Call Barfi over Gemini Live (primary) with automatic fallback (Dec 25 2026, branch `feat/voice-tutor-live`)

- **What changed**: a Call Barfi session now runs on **Gemini Live** (realtime native audio in and out) when it can,
  and switches automatically, before or mid-call, to the existing recorded-turn flow (device STT / Groq Whisper →
  LLM router groq→cloudflare→gonkagg→gonkabroker→gemini → Aura / ElevenLabs TTS). Only the voice engine changes: both
  engines drive the same machine phases (`starting` → `speaking` → `listening` …), mood and the same `LipSync`
  instance, so the 3D avatar (model, clips, mouth atlas, blinks) looks and moves the same. `src/tutor/stage/*` is untouched.
- **Server** (`api/_lib/tutor/live.ts`, `api/tutor.ts`): `start { live: true }` mints a Gemini Live **ephemeral token**
  (`POST v1beta/auth_tokens`, `uses: 1`, new session within 60 s, expires with the call + 30 s, max 7 min) with the
  whole `BidiGenerateContentSetup` locked in (model, Barfi's system instruction, voice, VAD, input/output
  transcription), so the system prompt stays on the server and the client's own setup is ignored. Then no LLM intro
  is made (`reply: null`, `live: { token, model, url, startBy, expiresAt }`). Mint failure (429/RESOURCE_EXHAUSTED,
  5xx, timeout, auth) → normal intro reply, `live: null`. New actions: `live` (re-mint for the session) and `intro`
  (opening line when Live failed before Barfi spoke). GET reports `live`. Limits: `live` and `intro` 6 / 10 min.
  The API key never leaves the server; only the failure kind is logged (never the token, never call text).
- **Persona**: `buildLiveSystemPrompt()` in `prompts.ts` shares the persona + level lines with `buildSystemPrompt()`
  and the same rules written for speech (short turns, react to a detail, ONE follow-up question, casual recasts,
  "Sorry, did you say …?", Afghan Dari wording, برفی). App cues (`api/_lib/tutor/liveCues.ts`): `[call connected]`
  (Barfi answers the phone), `[less than 40 seconds left]` (sent once at the 40 s wrap-up), explain-in-Dari/Pashto.
- **Client** (`src/tutor/live/`): `call.ts` (WebSocket to `…BidiGenerateContentConstrained?access_token=`),
  `protocol.ts` (messages, close-code classification: 1011 quota/unavailable, 1008 auth/inactivity, 1006 network),
  `audio.ts` (mic → 16 kHz PCM via AudioWorklet / ScriptProcessor; 24 kHz gapless player with a real clock),
  `lip.ts` (mouth shapes from the PCM: loudness/brightness per 50 ms → viseme keys on the playback clock →
  `LipSync.setTimeline`, the same `LipFrame` interface as the TTS path), `session.ts` (`LiveSession` controller +
  pure `fallbackPlan`). `useTutor.ts` wires it: `view.engine` (`live` | `turns`, also `data-engine` on the screen),
  `view.liveFail`, `view.liveMs`.
- **Turn-taking**: no barge-in on purpose — the microphone streams only on the learner's turn (owner rule: mic never
  on while Barfi speaks; also prevents phone speakers from interrupting Barfi). Server VAD ends the learner's turn
  after 700 ms of silence. The mic button still turns the mic off/on; typing and the explain buttons go into the Live
  session. Replay and the speed slider don't apply to the Live voice (replay is disabled on the learner's turn anyway).
- **Fallback rules** (`fallbackPlan`, tested): before Barfi spoke → `intro` action + spoken by the normal voice;
  the learner's words were heard but not answered → sent as a normal turn; otherwise → learner's turn (hands-free
  listen). Triggers: token mint failure, socket close before setup (quota/unavailable/auth/network), setup not answered
  in 8 s, no audio 9 s after a cue/turn, any mid-call close, mic refused, app sent to background.
- **Voice**: Gemini prebuilt **Sulafat** ("warm", female-sounding) as the closest to Aura `asteria` / the ElevenLabs
  voice (env `GEMINI_LIVE_VOICE` to change). Model `gemini-4-live` (env `GEMINI_LIVE_MODEL`; `gemini-live-1` is the
  newer one but its free tier allows only 5 RPM / 20 sessions a day). `GEMINI_LIVE_ENABLED=0` turns Live off.
- **Measured 2026-12-25 (preview, guest, sandbox in the US)**: Live token + start 0.7–0.9 s; WebSocket setup 0.55–0.59 s;
  Barfi's first audio 0.5–0.75 s after the connect cue; reply first audio **1.1–2.1 s after the learner stops speaking**
  (includes the 0.7 s VAD silence). Fallback turn: Groq Whisper 0.5–0.9 s + LLM (groq) 0.6–0.9 s + Aura TTS 3.0–4.0 s
  = **4.8–5.1 s** (web normally uses on-device recognition instead of Whisper). Real Chromium run against the preview
  (fake mic): engine `live`, avatar thinking → speaking → listening → speaking, 10 different mouth shapes, transcript
  filled, no console errors.
- **Languages**: Live docs list Persian `fa` and Pashto `ps` (https://ai.google.dev/gemini-api/docs/live-guide#supported-languages).
  Tested: English conversation OK (heard "I go" and recast "You went to the bazaar!"); Dari explanation in Afghan
  wording (گپ میزنیم); Pashto explanation in Pashto script. Spoken quality of Dari/Pashto still needs a native listen
  (samples in the sandbox: `/workspace/work/barfi-live-test/gemini-live-sample-{fa,ps}.mp3`, synthetic test learner).
- **Free-tier limits** (https://ai.google.dev/gemini-api/docs/rate-limits#gemini-4-live): gemini-4-live Free = RPM
  not set, **65,000 TPM**, RPD not set; Live sessions share a concurrent cap of **5 on Free** (stated for gemini-live-1:
  100 / 250 / 1,000 on paid tiers 1–3). gemini-live-1 Free = 5 RPM, 65,000 TPM, 20 RPD. Audio-only session max 15 min
  (calls are 5). Expect 429 / close 1011 when several calls run at once → the fallback takes over.
- **Privacy**: nothing of a call is saved (no transcript, audio or text logs, on device or server). Transcripts live
  only in memory for the captions and the end-of-call review, exactly like the recorded-turn flow. ⚠ Google's
  **Free tier** terms say content is "used to improve our products" (Paid tier: not) — this applies to every Gemini
  free-tier call, Live included; owner decision whether that is acceptable or a paid tier is needed.
- **Not verified**: a real phone (Android WebView getUserMedia + AudioWorklet, iOS Safari), echo on loudspeaker,
  a quota-hit under real load. The Android build is unchanged (no APK made).

## Streaming cloud voice for the recorded-turn flow (Dec 25 2026, PR #112, branch `feat/voice-tutor-tts`)
* Problem: the reply text showed 1–5 s before Barfi spoke (the app waited for the whole MP3; Aura makes speech at
  ~1.5x real time, so a 100-character reply took 4–5 s).
* `POST /api/tutor {action:"tts", stream:true}` → `audio/pcm;rate=24000` raw 16-bit mono PCM piped as it is made
  (`X-Tts-Provider: aura | elevenlabs`). Aura: Workers AI `encoding: linear16, container: none, sample_rate: 24000`.
  ElevenLabs: `/stream?output_format=pcm_24000` (Free plan OK; never send `optimize_streaming_latency` with
  `eleven_v3`/`eleven_v4*`, they answer 400). Google/Azure and old apps get the JSON answer as before.
* App: `src/tutor/speech/stream.ts` (Web Audio via the Live call's `WebPlayer`, made in the Start tap; first sentence
  and the rest requested together; explanation fetched while English plays; replay from memory). Lip sync reads
  the audio (`LiveLipFeed`) into the same `LipSync`. `useTutor` keeps the thinking face until the first sample is
  heard, then shows text + speaking together (2.5 s cap).
* Measured on the preview (from the sandbox): first audio 0.3–0.6 s after the reply for en/fa/ps (was 4.3–5.2 s for
  ~100-character English lines, 0.8–0.9 s for short Dari/Pashto); real Chromium on the preview: 0.37–0.45 s, text
  within 5 ms of the voice (old build: text ~1 s before the voice on short replies).

## Plans: free and Barfi Super (Dec 27 2026, branch `feat/tutor-plans`)

- **Super Barfi tab for everyone**, signed in (guests get "sign in to talk with Barfi"; every `/api/tutor` POST now
  needs a Supabase sign-in, Text Barfi included — chosen over IP+device keys because limits must hold across server
  instances and devices; the app already requires sign-in online).
- **Limits** (server: `public.tutor_quota` in `supabase/migrations/0020_super_barfi.sql`, mirrored in
  `api/_lib/tutor/plans.ts` PLAN_LIMITS, a PGlite test checks both):
  - free: 1 call a day (2 minutes), 5 text messages a day (Asia/Kabul days) → 429 `{error:"limit", plan:"free", remaining, resetAt}`;
    the app shows the upsell with a button to the Buy Super page; remaining calls/messages are shown to free users.
  - Super: 2 calls a day (5 minutes each), 30 messages per rolling 12 h → 429 `{error:"busy", plan:"super"}` only;
    the app says "Barfi is busy, try again later." — no counter, no limit text anywhere for Super.
  - A call's deadline = its plan length (session token exp, `tutor_open`'s 5 min clipped); turns/tts/live tokens are
    refused after it (+15 s grace on the last turn); the Gemini Live token expires with it (+30 s); the client ends the
    call at the deadline and the review screen says a friendly goodbye. Restarting a still-live call (replace) is free.
  - A chat message is counted only when Barfi answered; calls are counted when the call starts. One chat at a time per learner.
  - Counters only (`public.tutor_usage`: user, kind, time; purged after 2 days). Never any call/chat text.
  - Before migration 0020 (or if Supabase is down) the server falls back to in-memory FREE limits per instance.
  - The server reads the limits with the learner's OWN access token (RPC as `authenticated`), so no service key is needed.
- **One Super status**: `public.barfi_super_until(user)` = admin grant (`public.super_members`, honouring its end date;
  null end = for ever) OR Super bought in the app (`entitlements.plus_until`, read only; payment code untouched). Used by
  `tutor_quota` (server limits) and `my_super()` → app `store.superUntil` → `plusOf()` → unlimited energy
  (`src/lib/superPlan.ts`). An admin-added user gets the Super limits and unlimited energy immediately.
- **Ads**: none exist. `adsEnabled()` in `src/lib/superPlan.ts` (and `adsEnabledFor(plan)` in `api/_lib/tutor/plans.ts`) is the
  single check: **any future ad slot must check it — Super users never see ads.** "No ads" is not listed as a benefit while there are no ads.
- **Energy**: full refill 6 h → **18 h** (+1 every 12 min → every 36 min), `src/lib/energy.ts`; server check
  `0021_energy_18h.sql`. Out-of-energy screen offers "Get Barfi Super" → Buy Super page.
- **Buy Super page** (`src/screens/BuySuper.tsx`, view `superPlan`; from the tutor upsell, out-of-energy, Profile and
  Settings): benefits vs free plan, price 50 AFN / 30 days (existing `PAY_PRICES.plus30`), HesabPay disabled with
  "Coming soon!" (`SUPER_HESABPAY_READY = false`), mobile credit to `SUPER_CONTACT_PHONE` (+93 787 356 841, ONE constant in
  `src/lib/superPlan.ts`) with the WhatsApp-first warning and a wa.me button.
- **Admin › Super Barfi tab** (`src/screens/admin/SuperPanel.tsx`): analytics (active/expired × free/paid, added per month),
  list with email search and free/paid + active/expired filters, add by email with REQUIRED Free (gift) / Paid and a
  REQUIRED duration (number + Days/Weeks/Months; end = now + duration, calendar months; the end date is shown), optional
  amount and note, expire now, remove. Super bought in the app is listed read-only.
  Writes go through admin-checked RPCs (`admin_super_*`, `is_admin()`), like the other admin tabs.
- Strings: `src/i18n/superPlan.ts` (fa/ps/en). **Pashto strings need a native-speaker review.**
- Owner runs: `supabase/migrations/0020_super_barfi.sql`, then `0021_energy_18h.sql`.
