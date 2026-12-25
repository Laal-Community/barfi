# Barfi end-to-end tests (Playwright)

Test plan: [`docs/tutor-test-plan.md`](../../docs/tutor-test-plan.md). Kept in its own package so the app's
dependencies stay untouched.

```sh
cd tests/e2e
npm ci
npx playwright install chromium            # Debian/Ubuntu also: sudo npx playwright install-deps chromium
PW_BUILD=1 npx playwright test             # builds a local-only copy (no Supabase keys) into tests/e2e/.dist, then runs
npx playwright test smoke                  # regression smoke of existing flows
npx playwright test tutor                  # voice tutor (skips itself while the Super tab shows "coming soon")
npx playwright test perf --project=mobile  # FPS / heap / transfer size → results/perf-mobile.json
```

Live AI (real `api/tutor.ts` + Gonka, 3 LLM calls; mind the 6 requests/minute free tier):

```sh
GONKA_API_KEY=... GONKA_BASE_URL=https://.../v1 GONKA_MODEL=... TUTOR_SESSION_SECRET=$(openssl rand -hex 16) node server/api-server.mjs &
PW_LIVE=1 npx playwright test live --project=desktop
```

- `fixtures/fakeSpeech.js` replaces only the browser speech APIs (scripted recognition, a voice that fires real
  `boundary` events) and adds counters: mic on, live mic tracks, mic-while-speaking overlap, rAF, WebGL draw calls,
  page visibility. Chrome's fake microphone device stays real.
- `fixtures/mockTutor.ts` is a stand-in for `api/tutor.ts` with the same session rules (server-stamped 5-minute
  deadline, 410 after +15 s) and a virtual clock moved together with `page.clock`.
- Files are `*.e2e.ts` so the app's vitest run never picks them up.
- `./run-bg.sh <log> [args]` runs the suite detached (for sandboxes whose shell calls time out).
