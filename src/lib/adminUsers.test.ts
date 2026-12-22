import { describe, expect, it } from "vitest";
import {
  activeByBucket, activityDays, bucketStart, daysSinceLesson, filterUsers, growth, nameOf, planCounts, providersOf, toCsv,
  DEFAULT_FILTER, DEFAULT_GROWTH, type AdminUser,
} from "./adminUsers";
import { niceMax, ticksFor } from "../screens/admin/Chart";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const u = (o: Partial<AdminUser> & { id: string; created_at: string }): AdminUser => ({
  email: `${o.id}@example.com`, display_name: "", username: null, plan: "free", plus_until: null, level: 1, total_xp: 0,
  streak: 0, last_sign_in_at: null, provider: "email", lessons_30d: 0, last_lesson: null, ...o,
});
const rows: AdminUser[] = [
  u({ id: "a", display_name: "مریم", username: "maryam_k", created_at: "2026-12-20T08:00:00Z", last_lesson: "2026-12-20", lessons_30d: 3, total_xp: 120, provider: "google" }),
  u({ id: "b", display_name: "احمد", created_at: "2026-12-15T08:00:00Z", last_lesson: "2026-11-01", total_xp: 900, level: 4 }),
  u({ id: "c", username: "zarlakht", created_at: "2026-10-01T08:00:00Z", plan: "plus", plus_until: "2027-01-01T00:00:00Z", total_xp: 50 }),
  u({ id: "d", email: "noname@example.com", created_at: "2025-06-01T08:00:00Z", provider: "google", last_lesson: "2026-12-16" }),
];
const f = (o: Partial<typeof DEFAULT_FILTER>) => ({ ...DEFAULT_FILTER, ...o });

describe("admin learners table", () => {
  it("names a learner by in-app name, then username, then the email's local part", () => {
    expect(rows.map(nameOf)).toEqual(["مریم", "احمد", "@zarlakht", "noname"]);
  });

  it("searches names, usernames and emails, ignoring a leading @ and Arabic/Persian letter forms", () => {
    expect(filterUsers(rows, f({ q: "مریم" }), NOW).map((r) => r.id)).toEqual(["a"]);
    expect(filterUsers(rows, f({ q: "@zarl" }), NOW).map((r) => r.id)).toEqual(["c"]);
    expect(filterUsers(rows, f({ q: "NONAME@" }), NOW).map((r) => r.id)).toEqual(["d"]);
    expect(filterUsers(rows, f({ q: "احمد" }), NOW).map((r) => r.id)).toEqual(["b"]);
  });

  it("filters by plan, sign-up window, activity and sign-in method", () => {
    expect(filterUsers(rows, f({ plan: "plus" }), NOW).map((r) => r.id)).toEqual(["c"]);
    expect(filterUsers(rows, f({ plan: "free" }), NOW)).toHaveLength(3);
    expect(filterUsers(rows, f({ joined: "1d" }), NOW).map((r) => r.id)).toEqual(["a"]);
    expect(filterUsers(rows, f({ joined: "7d" }), NOW).map((r) => r.id)).toEqual(["a", "b"]);
    expect(filterUsers(rows, f({ activity: "active7" }), NOW).map((r) => r.id)).toEqual(["a", "d"]);
    expect(filterUsers(rows, f({ activity: "idle30" }), NOW).map((r) => r.id)).toEqual(["b"]);
    expect(filterUsers(rows, f({ activity: "never" }), NOW).map((r) => r.id)).toEqual(["c"]);
    expect(filterUsers(rows, f({ provider: "google" }), NOW).map((r) => r.id)).toEqual(["a", "d"]);
  });

  it("sorts newest first by default and by any column both ways", () => {
    expect(filterUsers(rows, DEFAULT_FILTER, NOW).map((r) => r.id)).toEqual(["a", "b", "c", "d"]);
    expect(filterUsers(rows, f({ sort: "total_xp", desc: true }), NOW).map((r) => r.id)).toEqual(["b", "a", "c", "d"]);
    expect(filterUsers(rows, f({ sort: "total_xp", desc: false }), NOW).map((r) => r.id)).toEqual(["d", "c", "a", "b"]);
    expect(filterUsers(rows, f({ sort: "created_at", desc: false }), NOW).map((r) => r.id)).toEqual(["d", "c", "b", "a"]);
  });

  it("does not change the rows it is given", () => {
    const copy = rows.map((r) => r.id);
    filterUsers(rows, f({ sort: "name", desc: false }), NOW);
    expect(rows.map((r) => r.id)).toEqual(copy);
  });

  it("counts plans, lists sign-in methods and days since the last lesson", () => {
    expect(planCounts(rows)).toEqual({ free: 3, plus: 1 });
    expect(providersOf(rows)).toEqual(["email", "google"]);
    expect(daysSinceLesson(rows[0], NOW)).toBe(0);
    expect(daysSinceLesson(rows[2], NOW)).toBeNull();
  });

  it("writes CSV with a BOM and quotes cells that need it", () => {
    const csv = toCsv([u({ id: "q", display_name: 'Ali, "the" kid', created_at: "2026-12-01T00:00:00Z" })]);
    expect(csv.startsWith("\uFEFFdisplay_name,username,email,plan")).toBe(true);
    expect(csv).toContain('"Ali, ""the"" kid"');
  });
});

describe("admin growth charts", () => {
  it("starts weeks on Saturday and months on the 1st, by the Kabul day", () => {
    expect(bucketStart(Date.parse("2026-12-20T12:00:00Z"), "week").toISOString().slice(0, 10)).toBe("2026-12-19");
    expect(bucketStart(Date.parse("2026-12-20T12:00:00Z"), "month").toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(bucketStart(Date.parse("2026-12-20T23:59:00Z"), "day").toISOString().slice(0, 10)).toBe("2026-12-21");
    // Friday 23:59 Kabul is still last week; Saturday 00:00 Kabul starts the next one.
    expect(bucketStart(Date.parse("2026-12-25T19:29:00Z"), "week").toISOString().slice(0, 10)).toBe("2026-12-19");
    expect(bucketStart(Date.parse("2026-12-25T19:30:00Z"), "week").toISOString().slice(0, 10)).toBe("2026-12-26");
  });

  it("counts sign-ups per bucket and a running total that includes earlier learners", () => {
    const b = growth(rows, { ...DEFAULT_GROWTH, range: "30d", interval: "week" }, NOW);
    expect(b[0].start).toBe("2026-11-21");
    expect(b.at(-1)).toMatchObject({ start: "2026-12-19", signups: 1, total: 4, free: 1, plus: 0 });
    expect(b.reduce((a, x) => a + x.signups, 0)).toBe(2);
    expect(b[0].total).toBe(2);
  });

  it("keeps empty buckets and covers every learner for the whole range", () => {
    const b = growth(rows, { ...DEFAULT_GROWTH, range: "all", interval: "month" }, NOW);
    expect(b[0].start).toBe("2025-06-01");
    expect(b).toHaveLength(19);
    expect(b.at(-1)!.total).toBe(4);
    expect(b.filter((x) => x.signups === 0).length).toBe(16);
  });

  it("filters the charts by plan and sign-in method", () => {
    expect(growth(rows, { range: "all", interval: "month", plan: "plus", provider: "all" }, NOW).at(-1)!.total).toBe(1);
    expect(growth(rows, { range: "all", interval: "month", plan: "all", provider: "google" }, NOW).at(-1)!.total).toBe(2);
    expect(growth([], { ...DEFAULT_GROWTH, range: "all" }, NOW)).toHaveLength(1);
  });

  it("averages daily active learners per bucket and asks for the right number of days", () => {
    const days = [{ day: "2026-12-14", learners: 2 }, { day: "2026-12-15", learners: 4 }, { day: "2026-12-21", learners: 9 }];
    expect(activeByBucket(days, "week")).toEqual([{ start: "2026-12-12", learners: 3 }, { start: "2026-12-19", learners: 9 }]);
    expect(activityDays({ ...DEFAULT_GROWTH, range: "90d" }, rows, NOW)).toBe(90);
    expect(activityDays({ ...DEFAULT_GROWTH, range: "all" }, rows, NOW)).toBe(569);
  });

  it("rounds the y axis to a friendly ceiling", () => {
    expect([0, 3, 7, 13, 48, 120, 999].map(niceMax)).toEqual([4, 4, 10, 20, 50, 200, 1000]);
    expect(ticksFor(20)).toEqual([0, 5, 10, 15, 20]);
    expect(ticksFor(50)).toEqual([0, 25, 50]);
    expect(ticksFor(10)).toEqual([0, 5, 10]);
  });
});
