-- Undo 0023_certificate_verification.sql: removes certificate verification (the registered certificates and their
-- public ids are DELETED, so every /verify link then answers "not found") and the Super badge lookup. Nothing else is
-- touched; certificates the app already made stay on each device. Run in the Supabase SQL editor only if needed.

drop function if exists public.super_badges(uuid[]);
drop function if exists public.admin_certificate_revoke(text, boolean, text);
drop function if exists public.verify_certificate(text);
drop function if exists public.certificate_issue(text, text, date, text, jsonb, text[]);
drop function if exists public.certificate_norm_id(text);
drop function if exists public.certificate_new_id();
drop table if exists public.certificates;
