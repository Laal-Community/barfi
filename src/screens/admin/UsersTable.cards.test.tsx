// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import UsersTable from "./UsersTable";
import { EXTRA_TEXT } from "../../i18n/extra";
import type { AdminUser } from "../../lib/adminUsers";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const rows: AdminUser[] = Array.from({ length: 45 }, (_, i) => ({
  id: `u${i}`, email: `learner${i}@example.com`, display_name: i % 2 ? `نام ${i}` : "", username: `user_${i}`, plan: i === 3 ? "plus" : "free",
  plus_until: null, level: 1, total_xp: i * 10, streak: 0, created_at: new Date(Date.UTC(2026, 11, 1 + (i % 19))).toISOString(),
  last_sign_in_at: null, provider: i % 3 ? "google" : "email", lessons_30d: 0, last_lesson: null,
}));
let root: Root | null = null, host: HTMLDivElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); });

describe("admin learners: filter sheet", () => {
  it("starts with the newest as cards, then Show all opens search with a filter sheet on demand", () => {
    host = document.createElement("div"); document.body.append(host); root = createRoot(host);
    act(() => root!.render(<UsersTable rows={rows} x={EXTRA_TEXT.fa.admin} locale="fa-AF" providers={["email", "google"]} />));
    expect(host.querySelector("table")).toBeNull();
    expect(host.querySelectorAll(".adm-user").length).toBe(10);
    act(() => (host!.querySelector(".admin-show-all") as HTMLButtonElement).click());
    expect(host.querySelectorAll("tbody tr").length).toBe(25);
    expect(host.querySelector(".adm-filter-grid")).toBeNull();
    act(() => (host!.querySelector(".adm-search-row .adm-btn") as HTMLButtonElement).click());
    expect(host.querySelectorAll(".adm-filter-grid select").length).toBe(6);
    const plan = host.querySelector(".adm-filter-grid select") as HTMLSelectElement;
    act(() => { plan.value = "plus"; plan.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(host.querySelectorAll("tbody tr").length).toBe(1);
    expect(host.querySelector(".adm-badge")?.textContent).toBe("۱");
  });
});
