// @vitest-environment jsdom
// The Super invite banner: progress, the Super link, that the free month is for the inviter, that normal invites don't
// count, the Super unlocked state, and the note under the normal invite card.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SuperInviteCard, NormalInviteNote } from "./SuperInvite";
import { PRO_INVITE_TEXT } from "../i18n/superInvite";
import { useStore } from "../store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLDivElement;
beforeEach(() => { el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); useStore.setState({ language: "fa" }); });
afterEach(() => { act(() => root.unmount()); el.remove(); });

const status = { invites: 1, kept: [], superCode: "K7M2QX", superCount: 1, superPending: 1, superClaimed: false, superFreeUntil: null };

describe("Super invite banner", () => {
  it("says 3 friends with the Super link give YOU a free month, that normal invites don't count, and shows the Super link", () => {
    act(() => root.render(<SuperInviteCard status={status} variant="section" t={PRO_INVITE_TEXT.en} />));
    const text = el.textContent!;
    expect(text).toContain("Invite 3 friends with your Super link and get Super Barfi free for one month");
    expect(text).toContain("1 of 3 friends joined with your Super link");
    expect(text).toContain("The Super month is for you, the inviter");
    expect(text).toContain("Normal invites don't count");
    expect(text).toContain("barfiaf.vercel.app/i/K7M2QX");
    expect(el.querySelectorAll(".pi-slots i.on").length).toBe(1);
    expect(el.querySelector("[role=progressbar]")!.getAttribute("aria-valuenow")).toBe("1");
  });
  it("has the same message in Dari and Pashto", () => {
    act(() => root.render(<SuperInviteCard status={status} variant="home" t={PRO_INVITE_TEXT.fa} />));
    expect(el.textContent).toContain("دعوت‌های عادی حساب نمی‌شوند");
    expect(el.textContent).toContain("۱ از ۳");
    act(() => root.render(<SuperInviteCard status={status} variant="home" t={PRO_INVITE_TEXT.ps} />));
    expect(el.textContent).toContain("عادي بلنې نه حسابېږي");
  });
  it("shows Super unlocked after the 3rd friend, without the link", () => {
    act(() => root.render(<SuperInviteCard status={{ ...status, superCount: 3, superClaimed: true, superFreeUntil: Date.UTC(2027, 1, 1) }} variant="section" t={PRO_INVITE_TEXT.en} />));
    expect(el.textContent).toContain("Super Barfi unlocked!");
    expect(el.textContent).toContain("2027");
    expect(el.querySelector(".pi-link")).toBeNull();
  });
  it("the normal invite card says the normal link doesn't count for the free month", () => {
    useStore.setState({ language: "ps" });
    act(() => root.render(<NormalInviteNote />));
    expect(el.textContent).toContain("د سوپر وړیا میاشت لپاره نه حسابېږي");
  });
});
