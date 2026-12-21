// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import AdminsList from "./AdminsList";
import { orderAdmins, isProtectedAdmin, PROTECTED_ADMIN_EMAIL } from "../../lib/adminConfig";
import type { AdminRow } from "../../lib/admin";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const row = (email: string): AdminRow => ({ email, added_by: null, created_at: "2026-12-01T00:00:00Z" });
let root: Root | null = null, host: HTMLDivElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); });
const render = (admins: AdminRow[], me = "b@x.af") => {
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  act(() => root!.render(<AdminsList admins={admins} me={me} busy={false} youText="you" removeText="remove" lastAdminText="last" onRemove={() => {}} />));
  return [...host.querySelectorAll("li")];
};

describe("protected first admin", () => {
  it("matches trimmed and case-insensitively", () => {
    expect(isProtectedAdmin(" MinanakWali@Gmail.com ")).toBe(true);
    expect(isProtectedAdmin("other@gmail.com")).toBe(false);
    expect(isProtectedAdmin(null)).toBe(false);
  });
  it("is always listed first, the others keep their order", () => {
    const r = orderAdmins([row("c@x.af"), row("a@x.af"), row(PROTECTED_ADMIN_EMAIL), row("b@x.af")]);
    expect(r.map((x) => x.email)).toEqual([PROTECTED_ADMIN_EMAIL, "c@x.af", "a@x.af", "b@x.af"]);
  });
  it("has no remove button for anyone, and looks like a normal row", () => {
    for (const me of ["b@x.af", PROTECTED_ADMIN_EMAIL]) {
      const li = render([row("c@x.af"), row(PROTECTED_ADMIN_EMAIL), row("b@x.af")], me);
      expect(li.map((l) => l.querySelector(".adm-mail")!.textContent!.replace(/ \(you\)$/, ""))).toEqual([PROTECTED_ADMIN_EMAIL, "c@x.af", "b@x.af"]);
      expect(li[0].querySelector("button")).toBeNull();
      expect(li[0].className).toBe(li[1].className);
      expect(li[0].children.length).toBe(1);
      expect(li[0].getAttribute("title")).toBeNull();
      expect(li[1].querySelector("button")!.disabled).toBe(false);
      expect(li[2].querySelector("button")!.disabled).toBe(false);
      act(() => root!.unmount()); root = null; host!.remove();
    }
  });
  it("keeps the last-admin rule for the others", () => {
    const li = render([row("b@x.af")]);
    const b = li[0].querySelector("button")!;
    expect(b.disabled).toBe(true);
    expect(b.title).toBe("last");
  });
});
