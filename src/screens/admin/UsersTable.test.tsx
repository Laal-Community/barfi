// @vitest-environment jsdom
// The admin page lists only the newest sign-ups until "Show all" is tapped; the full list keeps search and filters,
// and counts and charts still see every learner.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import UsersTable from "./UsersTable";
import { chartSize } from "./Chart";
import { extraFor } from "../../i18n/extra";
import { fd } from "../../lib/text";
import { growth, newestUsers, NEWEST_SHOWN, DEFAULT_GROWTH, type AdminUser } from "../../lib/adminUsers";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = 86_400_000, NOW = Date.UTC(2026, 11, 20, 12);
const users: AdminUser[] = Array.from({ length: 42 }, (_, i) => ({
  id: `u${String(i).padStart(2, "0")}`, email: `learner${i}@example.com`, display_name: i === 0 ? "مریم" : `Learner ${i}`,
  username: `user_${i}`, plan: i % 6 ? "free" : "plus", plus_until: null, level: 1, total_xp: i, streak: 0,
  // Shuffled order on purpose: the newest are picked by sign-up time, not by position.
  created_at: new Date(NOW - ((i * 17) % 42) * DAY).toISOString(), last_sign_in_at: null, provider: "email", lessons_30d: 0, last_lesson: null,
}));

let root: Root, el: HTMLDivElement;
beforeEach(() => { el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); });
afterEach(() => { act(() => root.unmount()); el.remove(); });

const x = extraFor("fa").admin;
const render = async (rows: AdminUser[]) => {
  await act(async () => { root.render(<UsersTable rows={rows} x={x} locale="fa-AF" providers={["email"]} />); });
};
const button = () => el.querySelector<HTMLButtonElement>(".admin-show-all");
const cardNames = () => [...el.querySelectorAll(".admin-user-row .admin-user-name")].map((n) => n.textContent);

describe("newestUsers", () => {
  it("picks the newest sign-ups first, at most ten, without changing the input", () => {
    const before = users.map((u) => u.id);
    const top = newestUsers(users);
    expect(top).toHaveLength(NEWEST_SHOWN);
    expect(NEWEST_SHOWN).toBe(10);
    const times = top.map((u) => Date.parse(u.created_at));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    const cutoff = Math.min(...times);
    expect(users.filter((u) => Date.parse(u.created_at) > cutoff)).toHaveLength(NEWEST_SHOWN - 1);
    expect(users.map((u) => u.id)).toEqual(before);
  });
  it("handles short lists and zero", () => {
    expect(newestUsers(users.slice(0, 3))).toHaveLength(3);
    expect(newestUsers(users, 0)).toEqual([]);
  });
});

describe("admin learners list", () => {
  it("shows only the 10 newest at first, as cards, with a Show all button carrying the full count", async () => {
    await render(users);
    expect(el.querySelectorAll(".admin-user-row")).toHaveLength(10);
    expect(el.querySelector("table")).toBeNull();
    expect(cardNames()).toEqual(newestUsers(users).map((u) => u.display_name));
    expect(button()?.textContent).toContain(x.showAll);
    expect(button()?.textContent).toContain(fd(42));
    expect(button()?.getAttribute("aria-expanded")).toBe("false");
    expect(el.textContent).toContain(x.newestShown(fd(10), fd(42)));
  });

  it("opens the full list (search, filters, table) on Show all, and closes it again", async () => {
    await render(users);
    await act(async () => { button()!.click(); });
    expect(button()?.getAttribute("aria-expanded")).toBe("true");
    expect(button()?.textContent).toBe(x.showLess);
    expect(el.querySelector(".admin-search")).not.toBeNull();
    expect(el.querySelector(".admin-users-scroll table")).not.toBeNull();
    expect(el.querySelectorAll("tbody tr")).toHaveLength(25); // first page of every learner
    expect(el.textContent).toContain(x.usersShown(fd(42), fd(42)));
    await act(async () => { button()!.click(); });
    expect(el.querySelector("table")).toBeNull();
    expect(el.querySelectorAll(".admin-user-row")).toHaveLength(10);
  });

  it("needs no Show all button when there are ten learners or fewer", async () => {
    await render(users.slice(0, 7));
    expect(el.querySelectorAll(".admin-user-row")).toHaveLength(7);
    expect(button()).toBeNull();
  });

  it("leaves the growth totals on every learner, not just the ten listed", () => {
    const b = growth(users, { ...DEFAULT_GROWTH, range: "all" }, NOW);
    expect(b.at(-1)?.total).toBe(42);
  });
});

describe("chartSize", () => {
  it("draws as wide as the card, between a phone's and the old desktop width", () => {
    expect(chartSize(330)).toEqual({ W: 330, H: 180 });
    expect(chartSize(200).W).toBe(260);
    expect(chartSize(900)).toEqual({ W: 640, H: 220 });
    expect(chartSize(0).W).toBe(640);
  });
});
