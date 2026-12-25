-- Undo 0018_save_progress.sql: removes public.save_progress. Saved progress is not touched. The app notices the
-- function is gone and saves with the older upsert again (full blob back on each save, as before 0018).

drop function if exists public.save_progress(jsonb, timestamptz);
