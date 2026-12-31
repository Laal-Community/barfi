// @vitest-environment jsdom
// The floating Super invite announcement: due on the 1st, 4th, 7th, … opening (counted per account per device, once per
// launch), × / Later / Escape close it for this opening only, never after the free Super month was given, never
// without migration 0024, and a guest's button opens sign-in.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

vi.mock("../lib/supabase", async (orig) => ({ ...(await orig<typeof import("../lib/supabase")>()), cloudEnabled: true }));
vi.mock("../lib/inviteStatus", async (orig) => ({ ...(await orig<typeof import("../lib/inviteStatus")>()), loadInviteStatus: vi.fn(async () => null) }));
vi.mock("./Account", () => ({ AccountSheet: () => <div data-testid="account-sheet" /> }));

import { SuperAnnouncement, SuperAnnouncementSheet, dueOnOpen, countOpen, resetOpenCount, announcementAllowed, OPENS_KEY } from "./SuperAnnouncement";
import { useInviteStatus, BACKEND_KEY, type InviteStatus } from "../lib/inviteStatus";
import { useCloud } from "../lib/supabase";
import { useGuest } from "../lib/guest";
import { useStore } from "../store";
import { PRO_INVITE_TEXT } from "../i18n/superInvite";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const status: InviteStatus = { invites: 0, kept: [], superCode: "K7M2QX", superCount: 0, superPending: 0, superClaimed: false, superFreeUntil: null };
let root: Root, el: HTMLDivElement;

function signIn(s: InviteStatus | null = status, backend: "ready" | "missing" | "unknown" = "ready") {
  act(() => {
    useCloud.setState({ user: { id: "u1" } } as never);
    useGuest.setState({ guest: false });
    useInviteStatus.setState({ backend, userId: "u1", status: s });
  });
}
/** One launch of the app: a fresh mount after the previous launch's counts are forgotten. */
function launch() {
  act(() => root?.unmount());
  el?.remove();
  resetOpenCount();
  el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
  act(() => root.render(<SuperAnnouncement home />));
  act(() => { vi.advanceTimersByTime(3000); });
  return !!document.querySelector(".super-announce");
}

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); useStore.setState({ language: "en" as never }); });
afterEach(() => { act(() => root?.unmount()); el?.remove(); vi.useRealTimers(); act(() => useCloud.setState({ user: null } as never)); });

describe("when the announcement is due", () => {
  it("is due on openings 1, 4, 7, 10 and not in between", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(dueOnOpen)).toEqual([1, 4, 7, 10]);
    expect(dueOnOpen(0)).toBe(false);
  });
  it("counts each account once per launch, separately", () => {
    resetOpenCount();
    expect(countOpen("a")).toBe(1);
    expect(countOpen("a")).toBe(1); // re-renders in the same launch
    expect(countOpen("b")).toBe(1);
    resetOpenCount();
    expect(countOpen("a")).toBe(2);
    expect(localStorage.getItem(`${OPENS_KEY}:a`)).toBe("2");
  });
  it("needs migration 0024 and an unclaimed month; a guest needs a device that saw 0024", () => {
    const base = { signedIn: true, backend: "ready", status, guestBackend: "unknown" };
    expect(announcementAllowed(base)).toBe(true);
    expect(announcementAllowed({ ...base, backend: "missing" })).toBe(false);
    expect(announcementAllowed({ ...base, status: { ...status, superClaimed: true } })).toBe(false);
    expect(announcementAllowed({ ...base, signedIn: false, status: null })).toBe(false);
    expect(announcementAllowed({ ...base, signedIn: false, status: null, guestBackend: "ready" })).toBe(true);
  });
});

describe("floating announcement", () => {
  it("shows on the 1st opening, then every 3rd (4th, 7th); closing only closes it this time", () => {
    signIn();
    const seen = [1, 2, 3, 4, 5, 6, 7].map(() => {
      const shown = launch();
      if (shown) act(() => (document.querySelector(".pa-later") as HTMLButtonElement).click());
      expect(document.querySelector(".super-announce")).toBeNull(); // Later closed it for this opening
      return shown;
    });
    expect(seen).toEqual([true, false, false, true, false, false, true]);
  });
  it("has the full message, the Super link and a labelled modal dialog", () => {
    signIn();
    launch();
    const d = document.querySelector(".super-announce")!;
    expect(d.getAttribute("role")).toBe("dialog");
    expect(d.getAttribute("aria-modal")).toBe("true");
    expect(document.getElementById("pa-title")!.textContent).toContain("Invite 3 friends with your Super link");
    expect(d.textContent).toContain("Important announcement");
    expect(d.textContent).toContain("0 of 3 friends joined with your Super link");
    expect(d.textContent).toContain("Normal invites don't count");
    expect(d.textContent).toContain("/i/K7M2QX");
    expect(d.querySelector("[aria-label=Close]")).not.toBeNull();
  });
  it("Escape and × close it", () => {
    signIn();
    launch();
    act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(document.querySelector(".super-announce")).toBeNull();
    [2, 3].forEach(() => launch());
    expect(launch()).toBe(true); // 4th opening
    act(() => (document.querySelector(".pi-close") as HTMLButtonElement).click());
    expect(document.querySelector(".super-announce")).toBeNull();
  });
  it("keeps focus inside: Tab from the last control goes back to the first", () => {
    signIn();
    launch();
    const buttons = [...document.querySelectorAll<HTMLButtonElement>(".pa-sheet button")];
    buttons[buttons.length - 1].focus();
    act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", cancelable: true })); });
    expect(document.activeElement).toBe(buttons[0]);
  });
  it("never shows once the free Super month was given", () => {
    signIn({ ...status, superCount: 3, superClaimed: true, superFreeUntil: Date.UTC(2027, 1, 1) });
    expect([1, 2, 3, 4].map(() => launch())).toEqual([false, false, false, false]);
  });
  it("never shows without migration 0024 (backend missing or not known yet)", () => {
    signIn(status, "missing");
    expect(launch()).toBe(false);
    localStorage.clear();
    signIn(status, "unknown");
    expect(launch()).toBe(false);
  });
  it("only on the Learn tab", () => {
    signIn();
    resetOpenCount();
    el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
    act(() => root.render(<SuperAnnouncement home={false} />));
    act(() => { vi.advanceTimersByTime(3000); });
    expect(document.querySelector(".super-announce")).toBeNull();
    act(() => root.render(<SuperAnnouncement home />));
    act(() => { vi.advanceTimersByTime(3000); });
    expect(document.querySelector(".super-announce")).not.toBeNull();
  });
  it("a guest sees it (when the device saw 0024) and its button opens sign-in", () => {
    act(() => {
      useCloud.setState({ user: null } as never);
      useGuest.setState({ guest: true });
      useInviteStatus.setState({ backend: "unknown", userId: null, status: null });
    });
    expect(launch()).toBe(false); // this device never saw the server with 0024
    localStorage.setItem(BACKEND_KEY, "ready");
    [2, 3].forEach(() => launch());
    expect(launch()).toBe(true);
    expect(document.querySelector(".pi-link")).toBeNull();
    act(() => (document.querySelector(".pa-signin") as HTMLButtonElement).click());
    expect(document.querySelector("[data-testid=account-sheet]")).not.toBeNull();
    expect(document.querySelector(".super-announce")).toBeNull();
  });
  it("reads the same in Dari and Pashto", () => {
    el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
    act(() => root.render(<SuperAnnouncementSheet status={status} t={PRO_INVITE_TEXT.fa} onClose={() => {}} />));
    expect(el.textContent).toContain("اعلان مهم");
    expect(el.textContent).toContain("دعوت‌های عادی حساب نمی‌شوند");
    act(() => root.render(<SuperAnnouncementSheet status={status} t={PRO_INVITE_TEXT.ps} onClose={() => {}} />));
    expect(el.textContent).toContain("مهم اعلان");
    expect(el.textContent).toContain("عادي بلنې نه حسابېږي");
  });
});
