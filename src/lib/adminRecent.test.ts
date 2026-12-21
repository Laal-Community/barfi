import { describe, expect, it } from "vitest";
import { recentSignups } from "./adminRecent";
import type { AdminUser } from "./adminUsers";

const u = (i: number, over: Partial<AdminUser> = {}): AdminUser => ({
  id: `u${i}`, email: `l${i}@example.com`, display_name: "", username: null, plan: "free", plus_until: null, level: 1, total_xp: 0,
  streak: 0, created_at: new Date(Date.UTC(2026, 11, i + 1)).toISOString(), last_sign_in_at: null, provider: "google", lessons_30d: 0, last_lesson: null, ...over,
} as AdminUser);

describe("recent sign-ups", () => {
  it("uses the learners list: newest first, with name, email and provider", () => {
    const r = recentSignups([u(1), u(3, { display_name: " مینا " }), u(2, { username: "zaid" })], [{ email: "x@y.z", created_at: "2026-01-01" }]);
    expect(r.map((x) => x.email)).toEqual(["l3@example.com", "l2@example.com", "l1@example.com"]);
    expect(r[0]).toMatchObject({ name: "مینا", provider: "google" });
    expect(r[1].name).toBe("@zaid");
    expect(r[2].name).toBe("");
  });
  it("falls back to admin_stats().recent until the learners list loads, and survives a missing email", () => {
    const r = recentSignups(null, [{ email: "a@b.c", created_at: "2026-12-01T00:00:00Z" }, { email: null, created_at: "2026-11-01T00:00:00Z" }]);
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ email: "a@b.c", name: "", provider: "" });
    expect(r[1].email).toBe("");
    expect(recentSignups(null, undefined)).toEqual([]);
  });
});
