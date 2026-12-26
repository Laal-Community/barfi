-- Barfi cloud save with a small answer (perf/sync-egress). Until now the app saved progress with
--   upsert into public.progress ... returning data
-- and got the WHOLE progress blob back on every save, only to see whether the server's clock checks
-- (0016_server_time.sql, trigger progress_time_guard) changed anything. That answer was most of the cloud save's egress.
--
--   * public.save_progress(p_data, p_updated_at)   the same upsert of the signed-in learner's own row, as that learner
--                                                  (SECURITY INVOKER: row level security, the column grants of 0016 and
--                                                  the progress_time_guard trigger all apply exactly as for the old
--                                                  upsert). It returns ONLY the top-level keys whose stored value is not
--                                                  what the app sent (the "clock" key the app sends is not stored and is
--                                                  never reported). An honest save returns {}.
--
-- The app (src/lib/progressSave.ts) calls this and, when it is not deployed yet, falls back to the old upsert, so the
-- order of deploying the app and running this file does not matter.
-- Additive only: one new function, nothing else changes. Idempotent: safe to run again. Works with or without 0016.
-- Run after 0017_saturday_week.sql. Undo with supabase/rollback/0018_save_progress_rollback.sql.

create or replace function public.save_progress(p_data jsonb, p_updated_at timestamptz default null)
returns jsonb
language plpgsql volatile security invoker
set search_path = public, pg_temp
as $$
declare
  me     uuid := auth.uid();
  stored jsonb;
  sent   jsonb;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'invalid progress' using errcode = '22023'; end if;
  insert into public.progress as p (user_id, data, updated_at)
       values (me, p_data, coalesce(p_updated_at, now()))
  on conflict (user_id) do update set data = excluded.data, updated_at = excluded.updated_at
  returning p.data into stored;
  sent := p_data - 'clock';
  -- What the server kept differently (usually nothing). A key the server dropped is not reported: the app keeps its
  -- own value then, exactly as it did with the full answer.
  return coalesce((select jsonb_object_agg(e.k, e.v) from jsonb_each(coalesce(stored, '{}'::jsonb)) as e(k, v)
                    where e.k <> 'clock' and (sent -> e.k) is distinct from e.v), '{}'::jsonb);
end $$;

revoke all on function public.save_progress(jsonb, timestamptz) from public, anon;
grant execute on function public.save_progress(jsonb, timestamptz) to authenticated;
