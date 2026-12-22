// The first admin. No other admin can remove this account: the server refuses (admin_remove and a trigger on
// public.admins, supabase/migrations/0015_protect_first_admin.sql) and the Admins tab lists it first with no remove
// button. Keep in sync with that migration.
export const PROTECTED_ADMIN_EMAIL = "minanakwali@gmail.com";

const norm = (e: string | null | undefined) => (e ?? "").trim().toLowerCase();
export const isProtectedAdmin = (email: string | null | undefined) => norm(email) === PROTECTED_ADMIN_EMAIL;

/** The protected admin first, then everyone else in the order given. */
export function orderAdmins<T extends { email: string }>(rows: readonly T[]): T[] {
  return [...rows.filter((r) => isProtectedAdmin(r.email)), ...rows.filter((r) => !isProtectedAdmin(r.email))];
}
