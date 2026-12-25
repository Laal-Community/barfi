# Hand-off: Barfi AI Voice Tutor (Super Barfi tab)

Keep this file current after every integration step. Anyone (another account, another developer) can resume from it.
Last update: 2026-12-25 10:45 Asia/Kabul (lead/integrator).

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
| `feat/voice-tutor-3d` (no PR number yet) | tutor 3D stage: viseme lip sync (drawn mouth atlas + jaw/lip morphs), blinks, expressions, still fallback | merged |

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

## Left to do

1. Client: speak Dari/Pashto explanation lines through the cloud voice (ElevenLabs) + LLM "TTS-only copy with
   diacritics" field (`explainTts`) in prompts/schema — in progress.
2. Review sheet of ~60 Dari/Pashto phrases rendered by ElevenLabs (zip + xlsx) for the owner — in progress.
3. Remaining QA data-testids (plan §2) on the screens.
4. QA phase 2: full e2e desktop + mobile (`tests/e2e`, `./run-bg.sh`), typecheck/test/build, secret scan of `dist`,
   release APK size + RECORD_AUDIO check.
5. APK: build in CI (Android debug APK workflow with `release=true` on `feat/voice-tutor`), sign locally, report size
   (debug APK was 33.6 MB; cap ~35 MB).
6. Owner: run `supabase/migrations/0019_tutor_sessions.sql` in the Supabase SQL editor (not run by us); set Vercel env.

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

LLM: `TUTOR_PROVIDERS` / `TUTOR_LLM_PROVIDER`, `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_STT_MODEL`, `CF_ACCOUNT_ID`, `CF_API_TOKEN`*,
`CF_MODEL`, `GONKA_API_KEY`, `GONKA_BASE_URL`, `GONKA_MODEL`, `GONKA2_API_KEY`, `GONKA2_BASE_URL`, `GONKA2_MODEL`,
`GEMINI_API_KEY`, `GEMINI_MODEL`. Session: `TUTOR_SESSION_SECRET`, `TUTOR_REQUIRE_SIGNIN`, `TUTOR_ALLOWED_ORIGINS`.
Supabase (server): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`. Voice: `TUTOR_TTS_PROVIDER`,
`ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL`, `GOOGLE_TTS_API_KEY`, `GOOGLE_TTS_VOICE`,
`AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `AZURE_TTS_VOICE`. App (optional): `VITE_TUTOR_URL`.
(*exact Cloudflare token name: see `docs/tutor-backend.md`.)

## Provider accounts that exist (names only)

Groq, Cloudflare Workers AI, Gonka (broker), Google Gemini (AI Studio), ElevenLabs (free plan), Supabase, Vercel.

## Known bugs / caveats

* Existing, not tutor: on desktop 1366 px the learning-path node popover opens ~345 px right of its node (Popover in
  `src/screens/Shell.tsx`). Not touched (unrelated screen).
* Real microphone / device speech recognition / TTS / lip sync on a physical Android phone: not tested by us.
* Barfi's GLB had no facial rig; the 3D agent added mouth atlas + morphs (see `art3d/tutor/`). Blender polish of a
  real jaw/lip rig would still improve it.
* Pashto strings and the pronunciation rules need a native-speaker check.
