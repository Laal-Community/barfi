# Server-trusted time

Changing the phone's clock must never grant anything time-based: a new streak day, energy coming back, a new day's
quests or weekly challenges, more Barfi Super. The phone's `Date.now()` is not used for any of them.

## On the device (`src/lib/clock.ts`)
- **Counter:** a monotonic clock that the settings can't change. Web: `performance.now()` (restarts with each page load).
  Android: `SystemClock.elapsedRealtime()` through `BarfiClockPlugin` (`src/lib/nativeClock.ts`), which keeps counting
  across app restarts and sleep until the phone reboots. One run of the counter is a *session*.
- **Anchor:** each answer from the server (`public.server_now()` signed out, `public.progress_clock()` signed in) pins
  the server's time to the counter. Then `now() = anchor.server + elapsed on the counter`, whatever the phone says.
  The anchor is saved, so on Android it survives closing the app.
- **Provisional:** with no anchor for this session (offline since the page loaded, or since a reboot), time is the
  phone's clock as it was when the session started (never earlier than the last server time seen) plus the counter.
  Clock changes while the app runs are ignored. On the web only, a forward jump after the page was hidden is believed
  (a sleeping laptop pauses `performance.now()`); the server checks it later.
- `today()` (lib/text) is the local day of `now()` in the phone's time zone: the same day as before, anchored to the
  server. Energy, Barfi Super and the study log use `now()` too.
- Each finished run is queued with a counter stamp (`QueuedRun.mono`: session, counter ms, anchor id).

## On the server (`supabase/migrations/0016_server_time.sql`)
- `progress_clock(session, counter, tz, runs)`: returns the time and a new anchor id (kept in `progress.clock_anchors`),
  and places each queued run in time **only from the counter**: same session → `now − elapsed`; an earlier session →
  the server's own stored anchor for it + elapsed. Its local day goes into `progress.verified_days`. Runs are checked
  once (`progress.checked_runs`). Runs that can't be placed keep their lessons and XP but don't grow the streak.
- Trigger `progress_time_guard` on every save: nothing may be dated after the learner's today (server time, their
  time zone; for 24 h after a time-zone change the earlier of the old and new zone's day); the streak is recomputed
  from the last saved streak through verified days (shields and repairs as in the app); energy is capped at what could
  have come back since the last save (+5 for combo/finish bonuses) unless a refill was used or bought. When something
  is cut, gems and quest claims earned in that save are not kept. The app takes the server's values back after the
  save (`lib/serverTime.ts`), quietly.
- Saves from older apps (no `clock` in the data) keep the old rules, except that no day after today counts.

## If the server functions are missing
The app keeps working exactly as before on its provisional clock: saves go through, nothing is lost, and the RPCs are
retried every 10 minutes (`lib/sync.ts`). Clock changes inside a session are still ignored; nothing is checked on the
server until 0016 runs.

## The week
Saturday to Friday, from `src/lib/week.ts` (`WEEK_START_DAY = 6`). The league week: `0017_saturday_week.sql`.
