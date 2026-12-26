-- Energy refills in 18 hours instead of 6 (owner, Dec 2026): +1 every 36 minutes below 30 (was every 12 minutes).
-- Mirrors src/lib/energy.ts (FULL_REFILL_MS / REGEN_MS). Replaces only public.barfi_energy_at from 0016_server_time.sql
-- (same signature, same rules otherwise), so the server's save check never lets energy come back faster than the app.
-- Until this is run the server still allows the old, faster rate: an upper bound, so nothing breaks either way.
-- Idempotent. Undo: run the barfi_energy_at definition from 0016 again (720000.0 instead of 2160000.0).
create or replace function public.barfi_energy_at(p_value int, p_at bigint, p_now bigint)
returns int
language sql immutable set search_path = '' as $$
  select case when p_value >= 30 then least(p_value, 35)
              else least(30, greatest(0, p_value) + greatest(0, floor((p_now - least(p_at, p_now)) / 2160000.0))::int) end;
$$;
