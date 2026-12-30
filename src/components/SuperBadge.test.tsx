// @vitest-environment jsdom
// The Barfi Super badge beside learners' names (components/SuperBadge.tsx + lib/superBadge.ts): shown only while Super
// is active, for the learner's own name from their own status and for others from the server's batched answer.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { SuperBadge, SuperBadgeIcon, BADGE_SEAL, BADGE_CHECK, BADGE_TEXT } from "./SuperBadge";
import { badgeVisible, BADGE_TTL_MS, flushSuperBadges, requestSuperBadges, resetSuperBadges, setBadgeFetcher, stale, useSuperBadges, type BadgeFetcher } from "../lib/superBadge";
import { useStore } from "../store";

const A = "00000000-0000-4000-8000-0000000000a1", B = "00000000-0000-4000-8000-0000000000b2", C = "00000000-0000-4000-8000-0000000000c3";
const html = (el: React.ReactElement) => renderToStaticMarkup(el);
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
/** Render in the DOM (the store's live state; server rendering would read the store's first state). */
function live(el: React.ReactElement): string {
  const div = document.createElement("div");
  const root = createRoot(div);
  act(() => root.render(el));
  const out = div.innerHTML;
  act(() => root.unmount());
  return out;
}

describe("badgeVisible", () => {
  const now = 1_000_000_000_000;
  it("own name: exactly the learner's own Super status", () => {
    expect(badgeVisible({ me: true, ownSuper: true })).toBe(true);
    expect(badgeVisible({ me: true, ownSuper: false, known: [true, now], now })).toBe(false);
  });
  it("someone else: only a fresh 'yes' from the server", () => {
    expect(badgeVisible({ me: false, ownSuper: true })).toBe(false); // my Super is not theirs
    expect(badgeVisible({ me: false, ownSuper: false, known: [false, now], now })).toBe(false);
    expect(badgeVisible({ me: false, ownSuper: false, known: [true, now], now })).toBe(true);
    expect(badgeVisible({ me: false, ownSuper: false, known: [true, now], now: now + 2 * BADGE_TTL_MS + 1 })).toBe(false);
  });
});

describe("batched lookups", () => {
  let calls: string[][] = [];
  let answer: Awaited<ReturnType<BadgeFetcher>> = { ids: [] };
  beforeEach(() => { resetSuperBadges(); calls = []; setBadgeFetcher(async (ids) => { calls.push(ids); return answer; }); });
  afterEach(() => { setBadgeFetcher(null); resetSuperBadges(); });

  it("asks once for every name on the screen, then keeps the answer", async () => {
    answer = { ids: [B] };
    requestSuperBadges([A, B, A, "not-a-uuid", null]);
    requestSuperBadges([C]);
    await flushSuperBadges();
    expect(calls).toEqual([[A, B, C]]);
    const k = useSuperBadges.getState().known;
    expect(k[A][0]).toBe(false); expect(k[B][0]).toBe(true); expect(k[C][0]).toBe(false);
    requestSuperBadges([A, B, C]);
    await flushSuperBadges();
    expect(calls.length).toBe(1);
  });

  it("asks again after BADGE_TTL_MS, so an expired Super loses its badge", async () => {
    answer = { ids: [B] };
    requestSuperBadges([B]); await flushSuperBadges();
    const t0 = useSuperBadges.getState().known[B][1];
    expect(stale(B, t0 + BADGE_TTL_MS - 1)).toBe(false);
    expect(stale(B, t0 + BADGE_TTL_MS + 1)).toBe(true);
    answer = { ids: [] };
    requestSuperBadges([B], t0 + BADGE_TTL_MS + 1); await flushSuperBadges();
    expect(useSuperBadges.getState().known[B][0]).toBe(false);
  });

  it("offline or signed out keeps what it had; a server without the function stops asking", async () => {
    answer = null;
    requestSuperBadges([A]); await flushSuperBadges();
    expect(useSuperBadges.getState().known[A]).toBeUndefined();
    answer = { missing: true };
    requestSuperBadges([A]); await flushSuperBadges();
    expect(useSuperBadges.getState().missing).toBe(true);
    requestSuperBadges([B]); await flushSuperBadges();
    expect(calls.length).toBe(2);
  });
});

describe("<SuperBadge>", () => {
  beforeEach(() => { resetSuperBadges(); setBadgeFetcher(async () => null); useStore.setState({ language: "fa", superUntil: 0, paid: { ...useStore.getState().paid, plusUntil: 0 } }); });
  afterEach(() => setBadgeFetcher(null));

  it("shows on my own name only while my Super is active", () => {
    expect(live(<SuperBadge me />)).toBe("");
    useStore.setState({ superUntil: Date.now() + 60_000 });
    expect(live(<SuperBadge me />)).toContain("data-super-badge");
    useStore.setState({ superUntil: Date.now() - 1 });
    expect(live(<SuperBadge me />)).toBe("");
  });

  it("shows on someone else's name when the server said they are Super", () => {
    expect(live(<SuperBadge userId={A} />)).toBe("");
    useSuperBadges.setState({ known: { [A]: [true, Date.now()] } });
    expect(live(<SuperBadge userId={A} />)).toContain("data-super-badge");
    expect(live(<SuperBadge userId={B} />)).toBe("");
  });

  it("is an accessible image with a tooltip, in Dari, Pashto and English", () => {
    for (const lang of ["fa", "ps", "en"] as const) {
      const s = html(<SuperBadgeIcon lang={lang} />);
      expect(s).toContain('role="img"');
      expect(s).toContain(`aria-label="${BADGE_TEXT[lang].label}"`);
      expect(s).toContain(`title="${BADGE_TEXT[lang].tip}"`);
    }
    expect(BADGE_TEXT.fa.label).toBe("سوپر برفی");
    expect(BADGE_TEXT.ps.label).toBe("سوپر برفي");
    expect(BADGE_TEXT.en.label).toBe("Barfi Super");
  });

  it("is the same seal on the public certificate page", () => {
    const page = readFileSync(resolve(process.cwd(), "public/verify/index.html"), "utf8");
    expect(page).toContain(`var SEAL = "${BADGE_SEAL}"`);
    expect(page).toContain(`var CHECK = "${BADGE_CHECK}"`);
  });
});

describe("every place a learner's name is shown uses the badge", () => {
  const src = (p: string) => readFileSync(resolve(process.cwd(), "src", p), "utf8");
  const sites: [string, number][] = [
    ["components/FeedCard.tsx", 1], ["components/SocialBits.tsx", 2], ["components/StudyBuddies.tsx", 3],
    ["components/FriendStreaks.tsx", 1], ["screens/Leaderboard.tsx", 2], ["screens/People.tsx", 1],
    ["screens/Profile.tsx", 1], ["screens/Shell.tsx", 1], ["screens/Admin.tsx", 1], ["screens/admin/UsersTable.tsx", 2],
  ];
  for (const [file, n] of sites) it(file, () => { expect(src(file).match(/<SuperBadge\b/g)?.length ?? 0).toBeGreaterThanOrEqual(n); });
});
