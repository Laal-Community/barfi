# Barfi voice tutor: architecture and team contract

Branch: `feat/voice-tutor` (integration branch; never merged to `main` without the owner). Each helper works on its
own branch off `feat/voice-tutor` and opens a PR **into `feat/voice-tutor`**. The lead reviews, merges, resolves
conflicts, builds the APK and writes the final report.

The single source of truth for interfaces is **`src/tutor/types.ts`** (app) and **`api/_lib/tutor/contract.ts`**
(data shapes shared by server and app). Change them only in a PR that also updates this file; tell the lead.

## What it is

Five-minute spoken English sessions with Barfi (the 3D snow leopard) inside the **Super Barfi** tab (nav tab id
`teacher`, badge «سوپر»; today it shows `PremiumSoon` in `src/screens/Shell.tsx`). English first; explanations in
Dari or Pashto on request; level-adaptive (beginner/intermediate/advanced); one gentle correction per turn; an
end-of-session review (did well, mistakes + corrections, new words, pronunciation notes, summary + score, next
practice). Website and Android APK run the same React code (Capacitor bundles `dist/` into the APK).

## Layers

```
Super Barfi tab (src/screens/Shell.tsx -> src/tutor/ui/SuperBarfi.tsx)              [lead / Agent 5]
  └─ TutorSession screen (src/tutor/ui/*)  ── state machine src/tutor/machine.ts      [lead / Agent 5]
        │                                  └─ timer src/tutor/timer.ts                [lead / Agent 5]
        ├─ TutorConversationService  src/tutor/conversation.ts  -> POST /api/tutor     [Agent 7 backend]
        ├─ TutorProgressService      src/tutor/progress.ts      -> Supabase (RLS)      [Agent 7 backend]
        ├─ SpeechRecognitionService ┐ web:     src/tutor/speech/web.ts (Web Speech)     [Agent 3 speech]
        ├─ SpeechSynthesisService   ┤ cloud:   src/tutor/speech/cloud.ts (+ AudioPlaybackService)
        │                           ┘ android: src/tutor/platform/android.ts -> BarfiVoice plugin [Agent 6]
        ├─ LipSyncService            src/tutor/lipsync.ts + lipsyncVisemes.ts           [Agent 4 3d]
        └─ TutorStage (3D Barfi)     src/tutor/stage/* + src/three/*  (2D still fallback) [Agent 4 3d]
  platform picker: src/tutor/platform/index.ts (capability detection, chooses implementations)  [lead]

Server (Vercel, Node):
  api/tutor.ts                      actions start | turn | review | tts, CORS, auth, limits   [Agent 7]
  api/_lib/llm/                     provider chain, fastest first: Groq, Cloudflare, Gonka.gg, GonkaBroker, Gemini [Agent 7]
  api/_lib/tutor/contract.ts        shared shapes (lead)
  api/_lib/tutor/                   levels, prompts, schemas, engine, session, validate, limits, auth, store [Agent 7 (+2)]
  api/stt.ts                        optional Groq Whisper speech-to-text fallback (audio never stored) [Agent 7]
  api/_lib/tts.ts                   optional cloud voice slot (Google Cloud TTS w/ SSML marks, Azure)  [Agent 3 research, Agent 7 wiring]
supabase/migrations/0019_tutor_sessions.sql  tutor_sessions + tutor_vocab + RLS + tutor_open/tutor_finish/tutor_purge (file only) [Agent 7]
android/app/src/main/java/af/barfi/app/BarfiVoicePlugin.java + manifest RECORD_AUDIO          [Agent 6]
```

A starter implementation of most layers is already on the branch (written by the lead before the split). Owners may
rewrite their files freely as long as the interfaces in `types.ts` hold.

## Session rules (shared by both platforms)

* **Exactly five minutes, server-stamped.** `start` returns `{token, sessionId, startedAt, deadline, serverNow}`.
  The token is an HMAC-signed `{sid, sub, lvl, lang, iat, exp}`; `turn` is refused (410 `session-over`) after
  `exp + 15 s`, `review` after `exp + 10 min`. The clock starts when the opening line is ready.
* **Timer** never counts with an interval: `remaining = deadline - (Date.now() + offset)`, where `offset` (server minus
  device clock) is refreshed from every server answer (`timer.ts`). Survives background, screen sleep and reload.
* **One session at a time:** the state machine ignores a second START; the active session is kept in localStorage
  (`ActiveSession`) and resumed after reload; the DB has a unique partial index (one `active` row per user) and
  `tutor_start` closes stale rows as `interrupted`.
* **Statuses:** `completed` (time ran out with the learner there), `ended_early` (learner ended), `interrupted` (app
  closed/killed and reopened after the deadline, or never reopened).
* **Microphone** only in phase `listening`, started by a tap (or auto after Barfi finishes when hands-free is on);
  visible red "mic on" indicator + stop button; stopped immediately on time-up, end, background, unmount.
* **No audio is stored or sent to Barfi's server.** STT runs in the browser (Chrome sends audio to Google's speech
  service; disclosed in the UI) or Android SpeechRecognizer. Transcripts are saved to the cloud only if the learner
  turns on "keep transcript"; the summary/review is always saved for progress.

## Phases (src/tutor/machine.ts)

`idle → starting → speaking ⇄ ready ⇄ listening → thinking → speaking … → ending → review`, plus `error`.
TIME_UP/END_EARLY from any active phase → `ending`; late replies are ignored.

## Lip sync

Engines report **word starts** (Web Speech `boundary`, Android `onRangeStart`, Google TTS `<mark>` time points).
`lipsyncPhonemes.ts` turns spelling into phonemes (dictionary of irregular common words + letter-to-sound rules) with
typical phoneme lengths; `lipsyncVisemes.ts` maps them to the 15-viseme set and spreads them over each word;
`LipSync` re-anchors on every boundary and gives per-frame `LipFrame {weights, viseme, open}` with coarticulation
(`blendAt`: overlapping fades that sum to 1, crisp lip closure for p/b/m and f/v, lip rounding ahead of o/u).

The 3D stage is `src/tutor/stage/TutorAvatar.tsx` (`<TutorAvatar state mood lipsync />`, states
idle/listening/thinking/speaking, expressions happy/encouraging/confused/thinking/listening/neutral; WebGL missing or
lost → his still picture). Barfi's `barfi.glb` now has 14 jaw/lip **morph targets** (`viseme_PP … viseme_U`), and the
stage lays a **mouth layer** (15 drawn mouths, two blended) and a **blink layer** over his face texture in one material
patch; base faces (smile, neutral, confused) crossfade. Build tools and what is still missing: `art3d/tutor/README.md`.

## Corrections: big mistakes out loud, small slips not (owner rule, Dec 2026)

* One correction per turn at most (`TurnReply.correction`), now with `severity: "minor" | "major"`.
* **Small slip** (wrong ending or form, missing article, small preposition; meaning clear): no spoken correction.
  Barfi at most echoes the idea correctly in its normal reaction; the card on screen shows it.
* **Big mistake** (meaning changes or is unclear: wrong word, missing verb, broken sentence): Barfi says, warmly and
  briefly, what was not quite right and the right form, then invites one retry (`retry: true`; the card shows
  «یک بار دیگر بگو»). Never two retries in a row, none in the last 40 s, none when the recogniser was unsure (<0.6).
* The threshold lives in `api/_lib/tutor/corrections.ts` (`judgeSeverity`, tests in `corrections.test.ts`): the
  model's own severity is used but kept gentle by a word-diff check. The Gemini Live prompt follows the same rule.

## Environment (server only, never `VITE_`)

Full list, defaults and provider limits: `docs/tutor-backend.md`. In short:

| Var | Purpose |
|---|---|
| `GROQ_API_KEY`, `GROQ_MODEL` (default `openai/gpt-oss-20b`) | 1st, fastest; small free quota |
| `LLMFLUX_API_KEY`, `LLMFLUX_MODEL` (default `sensenova-6.8-flash`), `LLMFLUX_BASE_URL` | 2nd, LLMFlux student credits (paid, streamed); `LLMFLUX_MIN_BALANCE` (50), `LLMFLUX_MAX_RPM` (4; the free plan allows 5/min for the whole account, shared with Kankorly), `LLMFLUX_MAX_RPD` (3000), `LLMFLUX_UNKNOWN_BALANCE_RPD` (200) |
| `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `CF_MODEL` (default `@cf/meta/llama-3.3-70b-instruct-fp8-fast`) | 3rd, Cloudflare Workers AI |
| `GONKA_BASE_URL` (`https://api.proxy.gonka.gg/v1`), `GONKA_API_KEY`, `GONKA_MODEL` | 4th, Gonka via Proxy by Gonka.gg |
| `GONKA2_BASE_URL` (`https://proxy.gonkabroker.com/v1`), `GONKA2_API_KEY`, `GONKA2_MODEL` | 5th, Gonka via GonkaBroker (6 req/min per key) |
| `GEMINI_API_KEY`, `TUTOR_GEMINI_MODEL` / `GEMINI_MODEL` | last, Gemini (the AI teacher's key) |
| `TUTOR_PROVIDERS` (`groq,llmflux,cloudflare,gonkagg,gonkabroker,gemini`), `TUTOR_PROVIDER`, `TUTOR_HEDGE_MS`, `TUTOR_AUTO_ORDER` | order and racing |
| `TUTOR_SESSION_SECRET` | HMAC key for session tokens (set it; falls back to a hash of an LLM key) |
| `SUPABASE_SERVICE_ROLE_KEY` (already set for error logs), optional `SUPABASE_JWT_SECRET` | DB-stamped sessions; local JWT check |
| `TUTOR_REQUIRE_SIGNIN=1` | no guest sessions |
| `TUTOR_TTS_PROVIDER` + `GOOGLE_TTS_*` / `AZURE_*` | optional cloud voice (off by default) |
| `TUTOR_ALLOWED_ORIGINS` | extra CORS origins (the APK's `https://localhost` and the site are built in) |
| app: `VITE_TUTOR_URL` | optional; web default `/api/tutor`, APK default `https://barfiaf.vercel.app/api/tutor` |

## Owner rules every agent must follow

Never touch HesabPay/payment code. Real 3D characters only (a static 2D portrait only as the weak-device / no-WebGL
fallback; never a CSS-animated 2D stand-in). Dari/Pashto UI is RTL; new Pashto strings get a `// ps: needs native
review` comment. Never name other language-learning apps anywhere. APK stays under ~35 MB. Never commit keystores,
passwords or tokens. Don't redesign unrelated screens. Never build: 3D Home mountain diorama, mountain-trail path,
streak lantern, full-screen confetti celebration takeover. No production DB migrations (files only), no Vercel/env
changes, never merge to `main`. Commit as `iamminanak`. Push early.

## Tests

`npm run typecheck` and `npm test` must pass on every PR. Unit tests live next to the code (`*.test.ts`): timer,
viseme mapping, lip sync, state machine, API validation, LLM adapters (fetch mocked).
