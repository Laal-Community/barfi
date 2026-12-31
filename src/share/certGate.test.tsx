// @vitest-environment jsdom
// The certificates page while certificates are locked: progress 0/2 and the "we'll check when you're online" note
// only while the invite count is really unknown, never when the server can't count invites yet (no migration 0024).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useStore } from "../store";
import { useCloud } from "../lib/supabase";
import { useInviteStatus } from "../lib/inviteStatus";
import { PRO_INVITE_TEXT } from "../i18n/superInvite";

vi.mock("../lib/supabase", async (orig) => ({ ...(await orig<typeof import("../lib/supabase")>()), getSupabase: async () => null }));
const { ShareGallery } = await import("./ShareMoments");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLDivElement;
beforeEach(() => {
  el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
  useStore.setState({ language: "fa", course: "en", completed: ["final-a2-1", "final-a2-2"], profile: { name: "Wali", level: 1, reason: 0, goal: 1 } } as never);
  useCloud.setState({ user: { id: "u1", email: "" } });
});
afterEach(() => { act(() => root.unmount()); el.remove(); useInviteStatus.setState({ backend: "unknown", userId: null, status: null }); });

describe("locked certificates", () => {
  it("without 0024: locked with 0/2 and no 'when you're online' note", async () => {
    useInviteStatus.setState({ backend: "missing", userId: null, status: null });
    await act(async () => { root.render(<ShareGallery />); });
    expect(el.querySelectorAll(".ms-item.cert.locked").length).toBe(1);
    expect(el.textContent).toContain("۰ از ۲");
    expect(el.textContent).not.toContain(PRO_INVITE_TEXT.fa.offline);
  });
  it("count not known yet (offline): says it will check when online", async () => {
    useInviteStatus.setState({ backend: "unknown", userId: null, status: null });
    await act(async () => { root.render(<ShareGallery />); });
    expect(el.textContent).toContain(PRO_INVITE_TEXT.fa.offline);
  });
});
