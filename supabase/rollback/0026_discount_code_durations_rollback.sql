-- Undo 0026_discount_code_durations.sql. Run in the Supabase SQL editor only if needed, THEN run
-- supabase/migrations/0025_barfi_plus_and_discount_codes.sql again (it is idempotent): that puts back 0025's
-- discount_quote, discount_apply_for, discount_mark_paid, admin_discount_list, admin_discount_save, admin_super_add and
-- (where public.purchases exists) fulfill_purchase exactly as they were.
-- * Forgets every code's duration (grant_unit / grant_count). Plans already switched on by a code keep their end.
--   Note what you need first:  select code, grant_unit, grant_count from public.discount_codes;
drop function if exists public.admin_discount_save(text, text, numeric, text[], int, timestamptz, boolean, text, text, int);
drop function if exists public.admin_discount_list();
alter table public.discount_codes drop constraint if exists discount_codes_grant_check;
alter table public.discount_codes drop column if exists grant_count;
alter table public.discount_codes drop column if exists grant_unit;
-- 0025's functions read no duration; until 0025 runs again these still mention it, so run 0025 right after this file.
drop function if exists public.discount_grant_end(timestamptz, text, int);
