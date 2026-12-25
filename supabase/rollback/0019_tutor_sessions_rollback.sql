-- Undo 0019_tutor_sessions.sql: removes the voice tutor's tables (sessions, reviews, saved transcripts and the tutor
-- word list are DELETED), its functions and its pg_cron job. Nothing else is touched. Run in the Supabase SQL editor
-- only if the voice tutor has to be removed; the app then keeps its results on the device only.

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'barfi-tutor-purge';
  end if;
end $$;

drop function if exists public.tutor_purge();
drop function if exists public.tutor_finish(uuid, text, jsonb, int, jsonb);
drop function if exists public.tutor_open(uuid, uuid, text, boolean);
drop table if exists public.tutor_vocab;
drop table if exists public.tutor_sessions;
