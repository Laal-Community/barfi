-- Barfi voice tutor (feat/voice-tutor): five-minute spoken English sessions with Barfi, their reviews and the words
-- learned. Additive only: two new tables and four functions; nothing existing is changed.
--
--   * public.tutor_sessions   one row per session. Opened by the SERVER (api/tutor.ts, service role) with the
--                             database's own clock: started_at = now(), ends_at = now() + 5 minutes. The app can never
--                             write the times. One active session per learner (unique partial index).
--   * public.tutor_vocab      the learner's tutor word list (one row per word, counted each time it comes up).
--   * public.tutor_open(...)  server only: closes the learner's stale active rows as 'interrupted', refuses a second
--                             live session unless asked to replace it, inserts the new row; returns its times (ms).
--   * public.tutor_finish(...) the signed-in learner: stores the review (and the transcript ONLY when they chose to
--                             keep it) for their own session; status and end time are decided by the server's clock.
--   * public.tutor_purge()    retention: transcripts are erased after 90 days, stale active rows closed (pg_cron).
--
-- Privacy: no audio is ever stored (speech is recognised on the device). The transcript column stays null unless the
-- learner turned on "keep transcript". Learners read and delete only their own rows (RLS); deleting a session or a
-- word is always allowed. Reviews and words are kept until the learner deletes them (or their account).
--
-- Idempotent: safe to run again. Run after 0018 (0018_save_progress.sql on perf/sync-egress); nothing here depends on
-- that number. Undo with supabase/rollback/0019_tutor_sessions_rollback.sql. Tested by supabase/tutor_sessions.sql.test.ts.

create table if not exists public.tutor_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  ended_at timestamptz,
  status text not null default 'active' check (status in ('active', 'completed', 'ended_early', 'interrupted')),
  level text not null check (level in ('beginner', 'intermediate', 'advanced')),
  turns int not null default 0 check (turns between 0 and 500),
  score smallint check (score between 0 and 100),
  summary jsonb check (summary is null or (jsonb_typeof(summary) = 'object' and pg_column_size(summary) <= 32768)),
  transcript jsonb check (transcript is null or (jsonb_typeof(transcript) = 'array' and pg_column_size(transcript) <= 65536)),
  created_at timestamptz not null default now(),
  check (ends_at > started_at)
);

create unique index if not exists tutor_sessions_one_active on public.tutor_sessions (user_id) where status = 'active';
create index if not exists tutor_sessions_user_started on public.tutor_sessions (user_id, started_at desc);

create table if not exists public.tutor_vocab (
  user_id uuid not null references auth.users (id) on delete cascade,
  word text not null check (char_length(word) between 1 and 60 and word = lower(word)),
  meaning text not null default '' check (char_length(meaning) <= 160),
  example text check (char_length(example) <= 200),
  times_seen int not null default 1 check (times_seen >= 1),
  first_session uuid references public.tutor_sessions (id) on delete set null,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (user_id, word)
);

-- ---------- row level security: a learner sees and deletes only their own rows; all writes go through functions ----------
alter table public.tutor_sessions enable row level security;
alter table public.tutor_vocab enable row level security;

revoke all on public.tutor_sessions from anon, authenticated;
revoke all on public.tutor_vocab from anon, authenticated;
grant select, delete on public.tutor_sessions to authenticated;
grant select, delete on public.tutor_vocab to authenticated;

drop policy if exists "tutor_sessions own read" on public.tutor_sessions;
create policy "tutor_sessions own read" on public.tutor_sessions for select to authenticated using (user_id = auth.uid());
drop policy if exists "tutor_sessions own delete" on public.tutor_sessions;
create policy "tutor_sessions own delete" on public.tutor_sessions for delete to authenticated using (user_id = auth.uid());
drop policy if exists "tutor_vocab own read" on public.tutor_vocab;
create policy "tutor_vocab own read" on public.tutor_vocab for select to authenticated using (user_id = auth.uid());
drop policy if exists "tutor_vocab own delete" on public.tutor_vocab;
create policy "tutor_vocab own delete" on public.tutor_vocab for delete to authenticated using (user_id = auth.uid());

-- ---------- server: open a session ----------
-- Returns {"ok":true,"id","started_at","ends_at"} (ms since epoch, the database's clock), or
-- {"ok":false,"conflict":true,"id","ends_at"} when the learner already has a live session and p_replace is false.
-- A session is live until 15 seconds after its deadline; older active rows are closed as 'interrupted' first.
create or replace function public.tutor_open(p_user uuid, p_session uuid, p_level text, p_replace boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  live record;
  t0 timestamptz := now();
begin
  if p_user is null or p_session is null then raise exception 'tutor_open: user and session are required' using errcode = '22023'; end if;
  if p_level not in ('beginner', 'intermediate', 'advanced') then raise exception 'tutor_open: bad level' using errcode = '22023'; end if;

  update public.tutor_sessions set status = 'interrupted', ended_at = ends_at
    where user_id = p_user and status = 'active' and ends_at + interval '15 seconds' < t0;

  select id, ends_at into live from public.tutor_sessions where user_id = p_user and status = 'active' for update;
  if found then
    if live.id = p_session then
      return jsonb_build_object('ok', false, 'conflict', true, 'id', live.id, 'ends_at', floor(extract(epoch from live.ends_at) * 1000));
    end if;
    if not coalesce(p_replace, false) then
      return jsonb_build_object('ok', false, 'conflict', true, 'id', live.id, 'ends_at', floor(extract(epoch from live.ends_at) * 1000));
    end if;
    update public.tutor_sessions set status = 'interrupted', ended_at = least(t0, ends_at) where id = live.id;
  end if;

  insert into public.tutor_sessions (id, user_id, started_at, ends_at, level)
    values (p_session, p_user, t0, t0 + interval '5 minutes', p_level);
  return jsonb_build_object('ok', true, 'id', p_session,
    'started_at', floor(extract(epoch from t0) * 1000), 'ends_at', floor(extract(epoch from t0 + interval '5 minutes') * 1000));
end $$;

-- ---------- learner: finish a session ----------
-- Only the caller's own row. The end time is the server's clock (never after the deadline); 'completed' is accepted
-- only once the deadline has (nearly) passed, otherwise it is recorded as 'ended_early'. The review is stored once;
-- calling again (a retry after a lost answer) changes nothing and returns 'duplicate'. Words from the review are
-- added to tutor_vocab. Returns 'saved' | 'duplicate' | 'not_found'.
create or replace function public.tutor_finish(p_session uuid, p_status text, p_review jsonb, p_turns int default 0, p_transcript jsonb default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  s record;
  st text := p_status;
  t0 timestamptz := now();
  v jsonb;
  w text;
  n int := 0;
begin
  if me is null then raise exception 'tutor_finish: sign in first' using errcode = '42501'; end if;
  if st not in ('completed', 'ended_early', 'interrupted') then raise exception 'tutor_finish: bad status' using errcode = '22023'; end if;
  if p_review is null or jsonb_typeof(p_review) <> 'object' or pg_column_size(p_review) > 32768 then
    raise exception 'tutor_finish: bad review' using errcode = '22023';
  end if;
  if p_transcript is not null and (jsonb_typeof(p_transcript) <> 'array' or pg_column_size(p_transcript) > 65536) then
    raise exception 'tutor_finish: bad transcript' using errcode = '22023';
  end if;

  select * into s from public.tutor_sessions where id = p_session and user_id = me for update;
  if not found then return 'not_found'; end if;
  if s.summary is not null then return 'duplicate'; end if;

  if st = 'completed' and t0 < s.ends_at - interval '20 seconds' then st := 'ended_early'; end if;

  update public.tutor_sessions set
    status = st,
    ended_at = coalesce(ended_at, least(t0, ends_at)),
    turns = least(500, greatest(0, coalesce(p_turns, 0))),
    score = case when jsonb_typeof(p_review->'score') = 'number' then least(100, greatest(0, round((p_review->>'score')::numeric)))::smallint end,
    summary = p_review,
    transcript = null -- chat text is never stored (owner rule); p_transcript is ignored
  where id = s.id;

  if jsonb_typeof(p_review->'vocab') = 'array' then
    for v in select value from jsonb_array_elements(p_review->'vocab') loop
      exit when n >= 12;
      w := lower(btrim(coalesce(v->>'word', '')));
      continue when w = '' or char_length(w) > 60;
      n := n + 1;
      insert into public.tutor_vocab as t (user_id, word, meaning, example, first_session)
        values (me, w, left(coalesce(v->>'meaning', ''), 160), left(v->>'example', 200), s.id)
        on conflict (user_id, word) do update set times_seen = t.times_seen + 1, last_seen = now(),
          meaning = case when t.meaning = '' then excluded.meaning else t.meaning end;
    end loop;
  end if;
  return 'saved';
end $$;

-- ---------- retention ----------
create or replace function public.tutor_purge()
returns void
language sql security definer set search_path = '' as $$
  update public.tutor_sessions set transcript = null where transcript is not null and started_at < now() - interval '90 days';
  update public.tutor_sessions set status = 'interrupted', ended_at = ends_at where status = 'active' and ends_at < now() - interval '1 hour';
$$;

revoke all on function public.tutor_open(uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.tutor_open(uuid, uuid, text, boolean) to service_role;
revoke all on function public.tutor_finish(uuid, text, jsonb, int, jsonb) from public, anon;
grant execute on function public.tutor_finish(uuid, text, jsonb, int, jsonb) to authenticated;
revoke all on function public.tutor_purge() from public, anon, authenticated;
grant execute on function public.tutor_purge() to service_role;

-- ---------- schedule (pg_cron) ----------
create extension if not exists pg_cron;
-- cron.schedule with an existing job name updates that job, so running this again keeps one.
select cron.schedule('barfi-tutor-purge', '23 3 * * *', 'select public.tutor_purge()');
