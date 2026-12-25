# Barfi voice tutor: backend, database and security

Server side of the five-minute spoken English sessions with Barfi. Everything here runs on Vercel (Node functions) and
Supabase. No API key ever reaches the browser or the APK. No audio is stored anywhere.

## Files

| Path | What |
|---|---|
| `api/tutor.ts` | the tutor endpoint: start, turn, review/end, tts |
| `api/stt.ts` | optional speech-to-text fallback (Groq Whisper) for devices without on-device recognition |
| `api/_lib/llm/` | provider layer: `openai.ts` (any OpenAI-compatible API), `groq.ts`, `cloudflare.ts`, `gonka.ts`, `gemini.ts`, `router.ts` (chain, cool-downs, racing), `json.ts` |
| `api/_lib/tutor/levels.ts` | level profiles (style, reply length, voice speed, what to correct), topics, level estimate |
| `api/_lib/tutor/prompts.ts` | Barfi's persona and teaching prompts, Dari/Pashto request detection, anti-repetition hints |
| `api/_lib/tutor/schemas.ts` | parsing and checking model answers (TurnReply, Review), speakable text, 1–3 sentences, fallback review |
| `api/_lib/tutor/engine.ts` | conversation logic: ask, repair once, de-repeat, review that always arrives |
| `api/_lib/tutor/session.ts` | HMAC-signed session token, 5-minute window, one live session per caller |
| `api/_lib/tutor/validate.ts`, `limits.ts`, `auth.ts`, `store.ts` | request validation, rate limits and CORS, Supabase token check, DB session opening |
| `supabase/migrations/0019_tutor_sessions.sql` | tables, RLS, functions, retention (file only; not applied to production) |
| `src/tutor/conversation.ts` | the app's client for `/api/tutor` (retries, offline, on-device review fallback) and `serverTranscribe()` |
| `src/tutor/progress.ts` | the app's results: on the device always, Supabase when signed in, retry queue |
| `scripts/tutor-eval.ts` | 15 learner conversations + a review, checked against the teaching rules (live only with keys) |

## API contract (`POST /api/tutor`, JSON ≤ 64 KB)

Send `Authorization: Bearer <Supabase access token>` when signed in. Without it the caller is a guest.

| action | body | 200 answer |
|---|---|---|
| `start` | `level` (beginner, intermediate or advanced), `lang` (fa or ps), `name?`, `recent?` (≤ 8 words), `replace?` | `{ token, sessionId, startedAt, deadline, serverNow, reply }` |
| `turn` | `token, history[≤30], text ≤ 600, confidence?, alternatives?[≤4], explainIn? (fa/ps), secondsLeft` | `{ reply, serverNow, deadline, secondsLeft }` |
| `review` or `end` | `token, history, notes` | `{ review, source: "model" or "fallback" }` |
| `tts` | `token, text ≤ 700, rate` | `{ provider, mime, audio, words }` (404 when no cloud voice is set up) |

`reply` is a `TurnReply` (`api/_lib/tutor/contract.ts`): `say` (English, 1–3 sentences, spoken), `explain` (Dari or
Pashto, only when asked or lost), `correction {said, better, why, kind}`, `vocab[]`, `pronunciation[]`, `mood`,
`levelHint`. `review` is a `Review`: `summary, wentWell[], corrections[], vocab[], pronunciation[], nextPractice,
score 0–100, suggestedLevel`. The parser also accepts the alternative names from the backend brief (`reply`,
`original/fixed/explain`, `newWords`, `didWell`, `mistakes`, `vocabulary`, `pronunciationNotes`).

Errors: 400 `bad-json | bad-body | bad-level | no-session | empty | bad-history | bad-action`; 401 `sign-in`
(invalid Supabase token: the app refreshes it once) or `bad-session`; 409 `active-session` (+ `deadline`); 410
`session-over`; 413 `too-large | too-long`; 429 `rate-limited | busy` + `Retry-After`; 502 `upstream | timeout | empty`;
503 `not-configured | auth-unavailable`. `GET` answers `{ configured, tts, serverNow }`.

`POST /api/stt { token, audio: base64 (≤ 1.5 MB), mime: audio/webm | ogg | mp4 | wav | mpeg, lang? }` answers
`{ text, confidence, language, seconds }`. It works only with a live session token. It answers 503 `stt-unavailable`
when its quota is used up, and the app then offers typing.

## Session rules

* **Five minutes, decided by the server.** For a signed-in learner the database's clock stamps `started_at` and
  `ends_at` (`tutor_open`); otherwise this server's clock does. The token is HMAC-signed `{sid, sub, lvl, lang, iat,
  exp}` with `exp - iat = 300 000 ms`. A turn is refused after `exp + 15 s`, the review after `exp + 10 min`. The clock
  starts when Barfi's opening line is ready, so model latency never eats the learner's time.
* **The token is bound to its owner.** A signed-in learner's token works only with that learner's Supabase token.
* **One live session.** The unique partial index in the DB allows one per learner, and memory allows one per
  learner or IP in an instance. A second `start` gets 409. `replace: true` closes the old session as `interrupted`.
  A replaced session's token is no longer answered.
* **Finishing.** The app calls `tutor_finish` (RLS, own row only). The server's clock sets the end time (never after
  the deadline). The app's `completed` becomes `ended_early` if the deadline is more than 20 s away. The review is
  stored once (retries return `duplicate`). The transcript is stored only if the learner kept it. Review words go to
  `tutor_vocab`.

## Provider chain (fastest first; owner rule)

`groq → cloudflare → gonkagg → gonkabroker → gemini` (`TUTOR_PROVIDERS` overrides the order, and `TUTOR_PROVIDER`
moves one provider to the front). When a provider fails, the same turn moves on to the next one at once:

| Failure | Cool-down |
|---|---|
| 429 | 20 s, or `Retry-After` if longer |
| 402 or a daily quota (per day, RPD/TPD, neurons) | until the next 00:00 UTC (or `Retry-After` if later) |
| 503, model unavailable, 5xx, timeout | 20 s |
| 400/401/empty or unusable answer | none; the next provider is tried |

The last provider is always tried, so a learner gets either an answer or a real error. Each instance also keeps
budgets so a provider is skipped before it says 429: `GROQ_MAX_RPM`=10, `GROQ_MAX_RPD`=100, `GONKA2_MAX_RPM`=6,
`CF_MAX_RPM`/`CF_MAX_RPD`/`GONKA_MAX_RPM` unlimited by default. If a slow provider has not answered after
`TUTOR_HEDGE_MS` (6 s), the next fast provider (Groq, Cloudflare, Gemini) is started too. The first good answer wins
and the other call is cancelled. With `TUTOR_AUTO_ORDER=1`, providers that have answered at least 3 times are
re-sorted by their median latency. All of this state lives in one function instance only. Shared cool-downs (a small
Supabase table) were left out on purpose; the providers' own 429s keep the chain correct.

Reasoning models are handled: thinking in `reasoning_content`/`reasoning`/`<think>` is dropped, `max_tokens` is at
least 600 for Gonka, and an answer cut off while still thinking is retried once with more room. Groq's gpt-oss
models get `reasoning_effort: "low"`. Cloudflare gets `options.rejectIfBusy` so a busy model fails at once.
Time budget per action, across every fallback: start 30 s, turn 30 s, review 45 s (`vercel.json` maxDuration 60 s).

Free-tier facts (from the owner's accounts, 2026-12-25): Groq has 10 requests/min, 100 requests/day and 8K tokens/min
per model, and no llama models on this account. Cloudflare Workers AI gives 10,000 neurons/day, reset at 00:00 UTC.
Proxy by Gonka.gg gives 1M free tokens, has no per-key RPM and a per-model queue (429 when full). GonkaBroker's free
key allows 6 requests/min for the whole key. **Production at scale needs paid tokens on at least one provider** (or
GonkaBroker's SMS-verified monthly free tier). The free quotas together cover a small pilot only.

## Database (`0019_tutor_sessions.sql`)

0018 is taken by `0018_save_progress.sql` (perf/sync-egress), so this is 0019. The architecture doc's
`0018_voice_tutor.sql` name is replaced.

* `tutor_sessions(id, user_id, started_at, ends_at, ended_at, status, level, turns, score, summary jsonb ≤ 32 KB,
  transcript jsonb ≤ 64 KB nullable, created_at)`, plus a unique active session per user.
* `tutor_vocab(user_id, word lowercase, meaning, example, times_seen, first_session, first_seen, last_seen)`.
* RLS: learners **select and delete** only their own rows. Neither table can be inserted or updated directly by
  the app. Writes happen only through `tutor_open` (service role only) and `tutor_finish` (authenticated, own row).
* Retention: `tutor_purge()` runs daily via pg_cron. It erases transcripts older than 90 days and closes abandoned
  active rows. Reviews and words are kept until the learner deletes them; deleting the account cascades.
* Rollback: `supabase/rollback/0019_tutor_sessions_rollback.sql`. Tests: `supabase/tutor_sessions.sql.test.ts`
  (PGlite).

## Security and privacy checklist

Keys are server-only. Every field is validated and size-capped, and names and recent words are sanitised before they
reach the prompt. The body is capped at 64 KB (1.5 MB of audio for STT). CORS allows only the site, its previews, the
APK and localhost. Supabase tokens are verified (locally with `SUPABASE_JWT_SECRET`, else by `/auth/v1/user` with a
cache). Rate limits apply per IP, per learner and per session, and guests get 2 sessions/hour and 4/day
(`TUTOR_REQUIRE_SIGNIN=1` turns guests off). Error logs hold only what failed and where, never the learner's words or
the model's answer. Audio for STT is forwarded once and never stored.

## Environment for Vercel (server only)

`GROQ_API_KEY`, `GROQ_MODEL`; `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `CF_MODEL`; `GONKA_BASE_URL=https://api.proxy.gonka.gg/v1`,
`GONKA_API_KEY`, `GONKA_MODEL=deepseek-ai/DeepSeek-V4-Flash-0731`; `GONKA2_BASE_URL=https://proxy.gonkabroker.com/v1`,
`GONKA2_API_KEY`, `GONKA2_MODEL`; `GEMINI_API_KEY` (exists); `TUTOR_PROVIDERS`; `TUTOR_SESSION_SECRET` (random 32+ bytes);
`SUPABASE_SERVICE_ROLE_KEY` (exists); optional `SUPABASE_JWT_SECRET`, `TUTOR_HEDGE_MS`, `TUTOR_AUTO_ORDER`,
`TUTOR_REQUIRE_SIGNIN`, budgets (`GROQ_MAX_RPM/RPD`, `GROQ_STT_MAX_RPD`, `CF_MAX_RPM/RPD`, `GONKA_MAX_RPM`,
`GONKA2_MAX_RPM`), `GROQ_STT_MODEL`, `*_REASONING_EFFORT`.

## Running

`npm test` runs every unit test with mocked providers. To try the prompts against the real models:
`GROQ_API_KEY=… CF_ACCOUNT_ID=… CF_API_TOKEN=… GONKA_BASE_URL=… GONKA_API_KEY=… node --experimental-transform-types scripts/tutor-eval.ts`
(cases are spaced 13 s apart; `--only=b3` runs one). Without keys it prints the prompts only.
Pashto explanations and fallback strings need a native speaker's review before release.
