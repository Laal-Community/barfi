// @vitest-environment jsdom
// Invites count only for genuinely new learners: the app keeps when an invite was opened and whether it already knew
// the learner then, sends both to public.buddy_accept, and says "for new learners only" when it did not count.
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("./supabase", async (orig) => ({ ...(await orig<typeof import("./supabase")>()), getSupabase: async () => ({ rpc }) }));

import { savePendingInvite, pendingInvite, pendingInviteInfo, parsePending, openedAgo } from "./invite";
import { acceptInvite } from "./buddies";
import { useCloud } from "./supabase";
import { PRO_INVITE_TEXT } from "../i18n/superInvite";
import { BUDDY_TEXT } from "../i18n/buddies";

const INVITER = "00000000-0000-4000-8000-000000000001";
beforeEach(() => { localStorage.clear(); rpc.mockReset(); useCloud.setState({ user: { id: "u1" } } as never); });

describe("pending invite", () => {
  it("keeps the code, when it was opened and whether the app knew the learner", () => {
    savePendingInvite("K7M2QX", false, 1000);
    expect(pendingInviteInfo()).toEqual({ code: "K7M2QX", at: 1000, existing: false });
    expect(pendingInvite()).toBe("K7M2QX");
  });
  it("opening the same link again keeps the first time, and 'known before' sticks", () => {
    savePendingInvite("K7M2QX", false, 1000);
    savePendingInvite("K7M2QX", true, 5000);
    expect(pendingInviteInfo()).toEqual({ code: "K7M2QX", at: 1000, existing: true });
    savePendingInvite("Q4WX8N", false, 9000); // another code starts over
    expect(pendingInviteInfo()).toEqual({ code: "Q4WX8N", at: 9000, existing: false });
  });
  it("reads a bare code saved by an older app version, and rejects junk", () => {
    expect(parsePending("K7M2QX")).toEqual({ code: "K7M2QX", at: 0, existing: false });
    expect(parsePending('{"code":"nope"}')).toBeNull();
    expect(parsePending("{")).toBeNull();
  });
  it("sends the age in seconds, or nothing when not known", () => {
    expect(openedAgo(10_000, 70_400)).toBe(60);
    expect(openedAgo(0)).toBeNull();
    expect(openedAgo(9_000, 1_000)).toBe(0);
  });
});

describe("accepting", () => {
  it("sends the open age and 'known before' to the server", async () => {
    savePendingInvite("K7M2QX", false, Date.now() - 120_000);
    rpc.mockImplementation(async (fn: string) => (fn === "buddy_accept" ? { data: INVITER, error: null } : fn === "referral_counted" ? { data: true, error: null } : { data: null, error: null }));
    expect(await acceptInvite("K7M2QX")).toBe("counted");
    const args = rpc.mock.calls.find((c) => c[0] === "buddy_accept")![1];
    expect(args).toMatchObject({ p_code: "K7M2QX", p_existing: false });
    expect(args.p_opened_ago).toBeGreaterThanOrEqual(119);
    expect(args.p_opened_ago).toBeLessThan(130);
    expect(pendingInvite()).toBeNull();
  });
  it("is 'not-new' when the server made no referral (the account already existed)", async () => {
    savePendingInvite("K7M2QX", false, Date.now());
    rpc.mockImplementation(async (fn: string) => (fn === "buddy_accept" ? { data: INVITER, error: null } : fn === "referral_counted" ? { data: false, error: null } : { data: null, error: null }));
    expect(await acceptInvite("K7M2QX")).toBe("not-new");
  });
  it("is 'not-new' when the app already knew the learner when the link was opened", async () => {
    savePendingInvite("K7M2QX", true, Date.now());
    rpc.mockImplementation(async (fn: string) => (fn === "buddy_accept" ? { data: INVITER, error: null } : { data: true, error: null }));
    expect(await acceptInvite("K7M2QX")).toBe("not-new");
    expect(rpc.mock.calls.find((c) => c[0] === "buddy_accept")![1]).toMatchObject({ p_existing: true });
  });
  it("a typed code sends no open time", async () => {
    rpc.mockImplementation(async (fn: string) => (fn === "buddy_accept" ? { data: INVITER, error: null } : { data: true, error: null }));
    await acceptInvite("Q4WX8N");
    expect(rpc.mock.calls.find((c) => c[0] === "buddy_accept")![1]).toMatchObject({ p_opened_ago: null, p_existing: false });
  });
  it("a server without 0024 gets the old call and counts as before", async () => {
    savePendingInvite("K7M2QX", true, Date.now());
    rpc.mockImplementation(async (fn: string, a: Record<string, unknown>) => fn === "buddy_accept" && "p_existing" in a
      ? { data: null, error: { code: "PGRST202", message: "Could not find the function" } }
      : fn === "buddy_accept" ? { data: INVITER, error: null } : { data: null, error: null });
    expect(await acceptInvite("K7M2QX")).toBe("counted");
    expect(rpc.mock.calls.filter((c) => c[0] === "buddy_accept").map((c) => Object.keys(c[1]).sort())).toEqual([
      ["p_code", "p_device", "p_existing", "p_opened_ago"], ["p_code", "p_device"]]);
  });
});

describe("the not-new message", () => {
  it("says the invite is for new learners only, in Dari, Pashto and English", () => {
    expect(`${BUDDY_TEXT.en.notNewTitle}. ${BUDDY_TEXT.en.notNewBody}`).toBe("This invite is for new learners only. Your account already exists, so this promotion doesn't apply.");
    expect(BUDDY_TEXT.fa.notNewTitle).toContain("یادگیرنده‌های تازه");
    expect(BUDDY_TEXT.ps.notNewTitle).toContain("نویو زده کوونکو");
    expect(PRO_INVITE_TEXT.en.note).toContain("Normal invites don't count");
  });
});
