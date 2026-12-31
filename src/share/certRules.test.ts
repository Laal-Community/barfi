// The certificate rules (share/certRules.ts): which tracks give a certificate in every course, the 2-invite unlock, the
// one-time cleanup of certificates that are no longer given, and the Super invite progress.
import { describe, expect, it } from "vitest";
import { getOutline, COURSE_IDS } from "../content";
import { tracksOf, certTracksOf, earnedCerts, cleanupCerts, keptCertKeys, readShare, certFor, markSeen, unseen, eligibleTrackKeys, type KV } from "./milestones";
import { certEligible, certLevelEligible, certUnlocked, certInviteProgress, superProgress, CERT_INVITES_NEEDED, PRO_INVITES_NEEDED } from "./certRules";
import { parseInviteStatus } from "../lib/inviteStatus";

const memKV = (init: Record<string, string> = {}): KV & { m: Map<string, string> } => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

describe("which tracks give a certificate", () => {
  it("never A0 or A1; A2 and every CEFR level above; any level that is not CEFR (a whole course)", () => {
    for (const l of ["A0", "A1", "a1", " A0 "]) expect([l, certLevelEligible(l)]).toEqual([l, false]);
    for (const l of ["A2", "B1", "B2", "C1", "C2", "مقدماتی", "پیشرفته", "خوش‌نویسی", ""]) expect([l, certLevelEligible(l)]).toEqual([l, true]);
  });
  it("lists exactly these certificates per course", () => {
    const keys = Object.fromEntries(COURSE_IDS.map((c) => [c, certTracksOf(getOutline(c, "fa")).map((t) => t.key)]));
    expect(keys).toEqual({
      code: ["code:intro", "code:web", "code:python", "code:dsa", "code:algo", "code:datasci", "code:a11y", "code:seo", "code:git", "code:sql", "code:ai"],
      en: ["en:a2-1", "en:b1-1", "en:b2-1", "en:c1-1", "en:cursive"],
      de: ["de:de-a2-1", "de:de-b1-1", "de:de-b2-1", "de:de-c1-1"],
      tr: ["tr:tr-a2-1", "tr:tr-b1-1", "tr:tr-b2-1", "tr:tr-c1-1"],
    });
  });
  it("gives none for a unit or a single section of a level: a level counts only when all its sections are done", () => {
    const en = getOutline("en", "fa");
    expect(earnedCerts(en, ["final-a2-1"])).toEqual([]);
    expect(earnedCerts(en, ["final-a1-1", "final-a1-2", "final-a1-3"])).toEqual([]);
    expect(earnedCerts(en, ["final-a2-1", "final-a2-2"]).map((t) => t.key)).toEqual(["en:a2-1"]);
  });
  it("is the same in Dari and Pashto", () => {
    for (const c of COURSE_IDS) expect(certTracksOf(getOutline(c, "ps")).map((t) => t.key)).toEqual(certTracksOf(getOutline(c, "fa")).map((t) => t.key));
    for (const c of COURSE_IDS) for (const t of tracksOf(getOutline(c, "fa"))) expect(certEligible(t)).toBe(eligibleTrackKeys().has(t.key));
  });
});

describe("unlocking with invites", () => {
  it("needs 2 friends who joined (normal or pro) and finished a lesson", () => {
    expect(CERT_INVITES_NEEDED).toBe(2);
    expect(certUnlocked("en:b1-1", null)).toBe(false);
    expect(certUnlocked("en:b1-1", { invites: 0 })).toBe(false);
    expect(certUnlocked("en:b1-1", { invites: 1 })).toBe(false);
    expect(certUnlocked("en:b1-1", { invites: 2 })).toBe(true);
    expect(certUnlocked("en:b1-1", { invites: 9 })).toBe(true);
  });
  it("keeps certificates the learner already had open without invites", () => {
    expect(certUnlocked("en:b1-1", { invites: 0, kept: ["en:b1-1"] })).toBe(true);
    expect(certUnlocked("en:c1-1", { invites: 0, kept: ["en:b1-1"] })).toBe(false);
  });
  it("shows progress capped at the goal", () => {
    expect(certInviteProgress(0)).toEqual({ have: 0, need: 2 });
    expect(certInviteProgress(5)).toEqual({ have: 2, need: 2 });
    expect(certInviteProgress(-1)).toEqual({ have: 0, need: 2 });
  });
});

describe("cleanup on the first open after the rule changed", () => {
  it("deletes A0/A1 (and unknown) certificates and their offered marks, keeps the rest as kept, once", () => {
    const kv = memKV();
    certFor("en:abc", "2026-12-01", kv);
    certFor("en:a1-1", "2026-12-02", kv);
    certFor("de:de-a1-1", "2026-12-02", kv);
    certFor("code:basics-1", "2026-12-02", kv);
    const b1 = certFor("en:b1-1", "2026-12-03", kv);
    const py = certFor("code:python", "2026-12-04", kv);
    markSeen(["track:en:a1-1", "track:en:b1-1", "streak:7", "unit:en:en-01"], kv);
    expect(cleanupCerts(kv).sort()).toEqual(["code:basics-1", "de:de-a1-1", "en:a1-1", "en:abc"]);
    const s = readShare(kv);
    expect(Object.keys(s.certs).sort()).toEqual(["code:python", "en:b1-1"]);
    expect(s.certs["en:b1-1"]).toEqual({ ...b1, kept: true });
    expect(s.certs["code:python"]).toEqual({ ...py, kept: true });
    expect(s.seen).toEqual(["track:en:b1-1", "streak:7", "unit:en:en-01"]);
    expect(keptCertKeys(kv).sort()).toEqual(["code:python", "en:b1-1"]);
    // Once: a certificate earned after the change is not marked kept by a later open.
    certFor("en:c1-1", "2027-01-01", kv);
    expect(cleanupCerts(kv)).toEqual([]);
    expect(readShare(kv).certs["en:c1-1"].kept).toBeUndefined();
    expect(unseen(["track:en:a1-1"], kv)).toEqual(["track:en:a1-1"]);
  });
  it("does nothing harmful on a new device", () => {
    const kv = memKV();
    expect(cleanupCerts(kv)).toEqual([]);
    expect(readShare(kv)).toEqual({ seen: [], certs: {}, rules: 2 });
  });
});

describe("the Super invite link", () => {
  it("needs 3 Super-link friends", () => {
    expect(PRO_INVITES_NEEDED).toBe(3);
    expect(superProgress(2)).toEqual({ have: 2, need: 3 });
    expect(superProgress(7)).toEqual({ have: 3, need: 3 });
  });
  it("reads the server's status, anything odd as zero", () => {
    expect(parseInviteStatus({ invites: 2, kept: ["en:b1-1", 3], pro_code: "K7M2QX", pro_count: 3, pro_pending: 1, pro_claimed: true, pro_until: 1800000000000 }))
      .toEqual({ invites: 2, kept: ["en:b1-1"], superCode: "K7M2QX", superCount: 3, superPending: 1, superClaimed: true, superFreeUntil: 1800000000000 });
    expect(parseInviteStatus({ invites: "x", pro_code: "nope" })).toEqual({ invites: 0, kept: [], superCode: null, superCount: 0, superPending: 0, superClaimed: false, superFreeUntil: null });
    expect(parseInviteStatus(null)).toBeNull();
  });
});
