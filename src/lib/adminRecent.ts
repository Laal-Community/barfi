// The overview's "recent sign-ups": built from admin_users() (name, email, provider; 0012_admin_users.sql) when it
// has loaded, otherwise from admin_stats().recent (email and date only; 0005_admin.sql), so no new migration is needed.
import { newestUsers, type AdminUser } from "./adminUsers";

export interface RecentSignup { key: string; name: string; email: string; provider: string; created_at: string }

export function recentSignups(users: readonly AdminUser[] | null, fallback: readonly { email: string | null; created_at: string }[] | undefined, n = 10): RecentSignup[] {
  if (users && users.length) {
    return newestUsers(users, n).map((u) => ({
      key: u.id,
      name: u.display_name.trim() || (u.username ? `@${u.username}` : ""),
      email: u.email ?? "",
      provider: u.provider ?? "",
      created_at: u.created_at,
    }));
  }
  return (fallback ?? []).slice(0, n).map((r, i) => ({ key: `${r.email ?? ""}|${r.created_at}|${i}`, name: "", email: r.email ?? "", provider: "", created_at: r.created_at }));
}
