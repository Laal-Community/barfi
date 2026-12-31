// @vitest-environment jsdom
// The Super link (invite 3 friends, get a free month of Super) is NEVER shown to a learner who has Barfi Super right
// now: no home banner, no section card on Profile / Buy page / Super Barfi tab, no floating announcement, no "unlocked"
// card, no note about it. Barfi Plus and free learners still see it, and it is called the Super link everywhere.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

vi.mock("../lib/supabase", async (orig) => ({ ...(await orig<typeof import("../lib/supabase")>()), cloudEnabled: true }));
vi.mock("../lib/inviteStatus", async (orig) => ({ ...(await orig<typeof import("../lib/inviteStatus")>()), loadInviteStatus: vi.fn(async () => null) }));
vi.mock("./Account", () => ({ AccountSheet: () => <div data-testid="account-sheet" /> }));
vi.mock("../three/Live3D", () => ({ Live3D: () => <span />, StillArt: () => null }));

import { SuperInviteBanner, NormalInviteNote } from "./SuperInvite";
import { SuperAnnouncement, resetOpenCount } from "./SuperAnnouncement";
import BuySuper from "../screens/BuySuper";
import { useInviteStatus, type InviteStatus } from "../lib/inviteStatus";
import { inviteLink, inviteCodeFromLocation } from "../lib/invite";
import { useCloud } from "../lib/supabase";
import { useGuest } from "../lib/guest";
import { useStore } from "../store";
import { PRO_INVITE_TEXT } from "../i18n/superInvite";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const status: InviteStatus = { invites: 0, kept: [], superCode: "K7M2QX", superCount: 1, superPending: 0, superClaimed: false, superFreeUntil: null };
let root: Root, el: HTMLDivElement;
const DAY = 86_400_000;

function as(plan: "free" | "plus" | "super", s: InviteStatus = status) {
  act(() => {
    useStore.setState({ language: "en" as never, superUntil: plan === "super" ? Date.now() + 30 * DAY : 0, barfiPlusUntil: plan === "plus" ? Date.now() + 30 * DAY : 0, paid: { userId: null, gems: 0, plusUntil: 0, checkedAt: 0 } });
    useCloud.setState({ user: { id: "u1", email: "u1@x.af" } } as never);
    useGuest.setState({ guest: false });
    useInviteStatus.setState({ backend: "ready", userId: "u1", status: s });
  });
}
const render = (node: React.ReactNode) => act(() => root.render(node));
const text = () => el.textContent ?? "";
const hasInvite = () => !!el.querySelector(".super-invite") || !!document.querySelector(".super-announce");

beforeEach(() => { localStorage.clear(); el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); });
afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); act(() => useCloud.setState({ user: null } as never)); });

describe("Super learners never see the Super link", () => {
  for (const variant of ["home", "section"] as const) {
    it(`banner (${variant}): hidden for Super, shown for Plus and free`, () => {
      as("super"); render(<SuperInviteBanner variant={variant} />); expect(hasInvite()).toBe(false);
      as("plus"); render(<SuperInviteBanner variant={variant} />); expect(hasInvite()).toBe(true);
      as("free"); render(<SuperInviteBanner variant={variant} />); expect(hasInvite()).toBe(true);
    });
  }
  it("the 'free month unlocked' card is not shown while Super is active either", () => {
    as("super", { ...status, superCount: 3, superClaimed: true, superFreeUntil: Date.now() + 20 * DAY });
    render(<SuperInviteBanner variant="section" />); expect(hasInvite()).toBe(false);
    render(<SuperInviteBanner variant="home" />); expect(hasInvite()).toBe(false);
  });
  it("the floating announcement never opens for Super (any opening), but does for Plus", () => {
    vi.useFakeTimers();
    as("super");
    for (let i = 0; i < 4; i++) {
      resetOpenCount();
      render(<SuperAnnouncement home />);
      act(() => { vi.advanceTimersByTime(3000); });
      expect(document.querySelector(".super-announce")).toBeNull();
      act(() => root.render(<></>));
    }
    localStorage.clear(); resetOpenCount();
    as("plus");
    render(<SuperAnnouncement home />);
    act(() => { vi.advanceTimersByTime(3000); });
    expect(document.querySelector(".super-announce")).not.toBeNull();
  });
  it("the normal-invite note does not mention the Super link to Super learners", () => {
    as("super"); render(<NormalInviteNote />);
    expect(el.querySelector('[data-testid="normal-invite-note"]')).toBeNull();
    as("plus"); render(<NormalInviteNote />);
    expect(el.querySelector('[data-testid="normal-invite-note"]')?.textContent).toBe(PRO_INVITE_TEXT.en.normalNote);
  });
  it("Buy page: no Super link for Super, shown for Plus", () => {
    as("super"); render(<BuySuper onBack={() => {}} />);
    expect(el.querySelector(".super-invite")).toBeNull();
    expect(text()).not.toContain(PRO_INVITE_TEXT.en.title);
    as("plus"); render(<BuySuper onBack={() => {}} />);
    expect(el.querySelector(".super-invite")).not.toBeNull();
  });
});

describe("it is called the Super link everywhere", () => {
  it("no UI string calls it a pro link (fa/ps/en)", () => {
    for (const lang of ["fa", "ps", "en"] as const) {
      const all = JSON.stringify(PRO_INVITE_TEXT[lang], (_k, v) => (typeof v === "function" ? v(1, 3) : v));
      expect(all).not.toMatch(/\bpro\b/i);
      expect(all).not.toMatch(/پرو\s|لینک پرو|پرو لینک/);
    }
    expect(PRO_INVITE_TEXT.en.linkLabel).toMatch(/Super/);
    expect(PRO_INVITE_TEXT.fa.copy).toContain("لینک سوپر");
    expect(PRO_INVITE_TEXT.ps.copy).toContain("سوپر لینک");
  });
  it("the /i/ link format still works", () => {
    const url = inviteLink("K7M2QX");
    expect(url).toMatch(/\/i\/K7M2QX$/);
    expect(inviteCodeFromLocation(new URL(url).pathname, "")).toBe("K7M2QX");
  });
});
