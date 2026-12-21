-- Barfi: the first admin (minanakwali@gmail.com) can never be removed or renamed by anyone through the app or API.
-- Run once in the Supabase SQL editor, after 0005_admin.sql. Safe to run again: every statement is idempotent.
-- It keeps row level security on public.admins exactly as it is (on, no policies, no grants to anon/authenticated).
--
--   * admin_remove() refuses the protected email (compared trimmed and case-insensitively) with errcode 42501.
--   * Triggers on public.admins refuse DELETE of that row, UPDATE of its email, and TRUNCATE of the table, so even a
--     direct table edit (e.g. with the service role key) can't drop it.
--   * The row is (re)inserted if it is missing. The protected email is also in src/lib/adminConfig.ts.

-- ---------- make sure the first admin exists ----------
insert into public.admins (email, added_by) values ('minanakwali@gmail.com', 'setup') on conflict (email) do nothing;

-- ---------- admin_remove: same as 0005, plus the protected-admin check ----------
create or replace function public.admin_remove(email text)
returns void
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  target text := lower(trim(coalesce(admin_remove.email, '')));
begin
  if not public.is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  if target = 'minanakwali@gmail.com' then
    raise exception 'this admin cannot be removed' using errcode = '42501';
  end if;
  -- One remove at a time, so two admins removing each other can never leave none.
  lock table public.admins in share row exclusive mode;
  if not exists (select 1 from public.admins a where a.email = target) then
    return;
  end if;
  if (select count(*) from public.admins) <= 1 then
    raise exception 'cannot remove the last admin' using errcode = 'P0001';
  end if;
  delete from public.admins a where a.email = target;
end;
$$;

revoke all on function public.admin_remove(text) from public, anon;
grant execute on function public.admin_remove(text) to authenticated;

-- ---------- triggers: no delete, rename or truncate of the protected row ----------
create or replace function public.admins_protect_first()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'TRUNCATE' then
    if exists (select 1 from public.admins a where lower(trim(a.email)) = 'minanakwali@gmail.com') then
      raise exception 'this admin cannot be removed' using errcode = '42501';
    end if;
    return null;
  end if;
  if lower(trim(old.email)) = 'minanakwali@gmail.com'
     and (tg_op = 'DELETE' or lower(trim(new.email)) is distinct from lower(trim(old.email))) then
    raise exception 'this admin cannot be removed' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.admins_protect_first() from public, anon, authenticated;

drop trigger if exists admins_protect_first on public.admins;
create trigger admins_protect_first
  before delete or update of email on public.admins
  for each row execute function public.admins_protect_first();

drop trigger if exists admins_protect_first_truncate on public.admins;
create trigger admins_protect_first_truncate
  before truncate on public.admins
  for each statement execute function public.admins_protect_first();
