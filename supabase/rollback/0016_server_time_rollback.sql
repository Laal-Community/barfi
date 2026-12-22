-- Undo 0016_server_time.sql: removes the save guard, the clock functions and the time columns of public.progress,
-- and gives the app back its table-wide insert/update grant (as in 0001/0002). Saved progress (the data column) is
-- not touched. Run in the Supabase SQL editor only if server-trusted time has to be switched off; the app keeps
-- working without it (its clock then stays provisional and nothing is checked on the server).

drop trigger if exists progress_time_guard on public.progress;
drop function if exists public.progress_time_guard();
drop function if exists public.progress_clock(text, double precision, text, jsonb);
drop function if exists public.server_now();
drop function if exists public.barfi_streak_advance(int, date, int, date);
drop function if exists public.barfi_energy_at(int, bigint, bigint);
drop function if exists public.barfi_today(text, text, timestamptz, timestamptz);
drop function if exists public.barfi_valid_tz(text);

alter table public.progress drop column if exists tz;
alter table public.progress drop column if exists tz_prev;
alter table public.progress drop column if exists tz_changed_at;
alter table public.progress drop column if exists verified_days;
alter table public.progress drop column if exists checked_runs;
alter table public.progress drop column if exists clock_anchors;
alter table public.progress drop column if exists server_seen_at;

grant select, insert, update on public.progress to authenticated;
