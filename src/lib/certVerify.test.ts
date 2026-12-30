// Certificate verification in the app (lib/certVerify.ts, share/verify.ts, share/qr.ts).
import { describe, expect, it } from "vitest";
import { certVerifyOn, CERT_VERIFY_FOR, issueCertificate, normVerifyId, prettyVerifyId, verifyUrl, verifyUrlShort, type IssueCall } from "./certVerify";
import { ensureCertVerified } from "../share/verify";
import { certFor, readShare, type KV } from "../share/milestones";
import { qrMatrix } from "../share/qr";

const ID = "K7QM3XRT9PWDHB2F";
const memKV = (): KV => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }; };

describe("verification ids", () => {
  it("reads an id typed any way", () => {
    for (const s of [ID, "k7qm-3xrt-9pwd-hb2f", " K7QM 3XRT 9PWD HB2F ", "https://barfiaf.vercel.app/verify/K7QM-3XRT-9PWD-HB2F", "K7QM_3XRT.9PWD/HB2F".replace("/", "")]) expect(normVerifyId(s)).toBe(ID);
    expect(normVerifyId("K7QM-3XRT-9PWD-HB2")).toBeNull();
    expect(normVerifyId("O0I1-3XRT-9PWD-HB2F")).toBeNull(); // 0, O, 1, I are never used
    expect(normVerifyId("<script>")).toBeNull();
  });
  it("prints XXXX-XXXX-XXXX-XXXX and the public link", () => {
    expect(prettyVerifyId(ID)).toBe("K7QM-3XRT-9PWD-HB2F");
    expect(verifyUrl(ID)).toBe("https://barfiaf.vercel.app/verify/K7QM-3XRT-9PWD-HB2F");
    expect(verifyUrlShort(ID)).toBe("barfiaf.vercel.app/verify/K7QM-3XRT-9PWD-HB2F");
  });
  it("one switch decides who gets it (everyone now; Super only when changed)", () => {
    expect(CERT_VERIFY_FOR).toBe("everyone");
    expect(certVerifyOn(false)).toBe(true);
    expect(certVerifyOn(false, "super")).toBe(false);
    expect(certVerifyOn(true, "super")).toBe(true);
  });
});

describe("issueCertificate", () => {
  const input = { trackKey: "en:a1", certNo: "BRF-K7QM-3XRT", day: "2026-12-29", name: "Wali", names: { fa: "a", ps: "b", en: "c" }, finals: ["final-a1"] };
  it("sends the track and returns the server's id", async () => {
    let sent: Record<string, unknown> = {};
    const call: IssueCall = async (a) => { sent = a; return { data: { id: ID, issued_on: "2026-12-29", revoked: false }, error: null }; };
    expect(await issueCertificate(input, call)).toEqual({ id: ID, revoked: false });
    expect(sent).toMatchObject({ p_track_key: "en:a1", p_cert_no: "BRF-K7QM-3XRT", p_day: "2026-12-29", p_name: "Wali", p_finals: ["final-a1"] });
  });
  it("tells apart not earned yet, a server without the migration, offline and errors", async () => {
    expect(await issueCertificate(input, async () => ({ data: null, error: { code: "22023", message: "not_earned" } }))).toBe("not_earned");
    expect(await issueCertificate(input, async () => ({ data: null, error: { code: "PGRST202", message: "Could not find the function" } }))).toBe("missing");
    expect(await issueCertificate(input, async () => { throw new TypeError("Failed to fetch"); })).toBe("offline");
    expect(await issueCertificate(input, async () => ({ data: { id: "nope" }, error: null }))).toBeNull();
  });
});

describe("ensureCertVerified", () => {
  const facts = { names: { fa: "انگلیسی A1", ps: "انګلیسي A1", en: "English A1" }, finals: ["final-a1"] };
  it("registers once, remembers the id on the device, and updates only when the name changes", async () => {
    const kv = memKV(); const record = certFor("en:a1", "2026-12-29", kv);
    const calls: Record<string, unknown>[] = [];
    const call: IssueCall = async (a) => { calls.push(a); return { data: { id: ID, revoked: false }, error: null }; };
    expect(await ensureCertVerified({ trackKey: "en:a1", record, name: "Wali", ...facts }, { isSuper: false, call, store: kv })).toBe(ID);
    expect(readShare(kv).certs["en:a1"]).toMatchObject({ verify: ID, verifyName: "Wali" });
    expect(await ensureCertVerified({ trackKey: "en:a1", record, name: "Wali", ...facts }, { isSuper: false, call, store: kv })).toBe(ID);
    expect(calls.length).toBe(1);
    await ensureCertVerified({ trackKey: "en:a1", record, name: "Wali M Minanak", ...facts }, { isSuper: false, call, store: kv });
    expect(calls.length).toBe(2);
    expect(calls[1]).toMatchObject({ p_name: "Wali M Minanak", p_cert_no: record.id });
  });
  it("offline or signed out: the certificate is made without a link (null), and tried again next time", async () => {
    const kv = memKV(); const record = certFor("en:a2", "2026-12-29", kv);
    expect(await ensureCertVerified({ trackKey: "en:a2", record, name: "Wali", ...facts }, { isSuper: false, call: null, store: kv })).toBeNull();
    expect(await ensureCertVerified({ trackKey: "en:a2", record, name: "Wali", ...facts }, { isSuper: false, call: async () => { throw new Error("offline"); }, store: kv })).toBeNull();
    expect(readShare(kv).certs["en:a2"].verify).toBeUndefined();
  });
});

describe("QR code", () => {
  it("encodes the verify link in a square matrix with the three finder squares", () => {
    const m = qrMatrix(verifyUrl(ID));
    const n = m.length;
    expect(n).toBeGreaterThanOrEqual(29);
    expect(m.every((r) => r.length === n)).toBe(true);
    for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
      for (let i = 0; i < 7; i++) { expect(m[r][c + i]).toBe(true); expect(m[r + 6][c + i]).toBe(true); expect(m[r + i][c]).toBe(true); }
    }
  });
});
