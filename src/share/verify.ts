// Giving a certificate its public verification id (lib/certVerify.ts), once per track, and remembering it with the
// certificate on this device (share/milestones CertRecord.verify) so it is printed the same every time, offline too.
import { readShare, setCertVerify, type CertRecord, type KV } from "./milestones";
import { appIssueCall, certVerifyOn, issueCertificate, type IssueCall, type IssueInput } from "../lib/certVerify";

export interface EnsureDeps {
  /** Is the learner Super right now (for the CERT_VERIFY_FOR switch)? */
  isSuper: boolean;
  /** The RPC; default: the app's Supabase client (null when signed out or without cloud). */
  call?: IssueCall | null;
  store?: KV;
}

/**
 * The certificate's verification id: the one remembered on this device when the name on it has not changed since,
 * otherwise registered (or the name updated) on the server. null when verification is off for this learner, or the
 * certificate could not be registered yet (offline, signed out, progress not saved yet): it is tried again next time.
 */
export async function ensureCertVerified(input: Omit<IssueInput, "certNo" | "day"> & { record: CertRecord }, deps: EnsureDeps): Promise<string | null> {
  if (!certVerifyOn(deps.isSuper)) return null;
  const have = readShare(deps.store).certs[input.trackKey] ?? input.record;
  const name = input.name.trim();
  if (have.verify && have.verifyName === name) return have.verify;
  if (!name) return have.verify ?? null;
  const call = deps.call !== undefined ? deps.call : await appIssueCall();
  if (!call) return have.verify ?? null;
  const r = await issueCertificate({ ...input, name, certNo: input.record.id, day: input.record.day }, call);
  if (r && typeof r === "object") {
    setCertVerify(input.trackKey, { verify: r.id, verifyName: name }, deps.store);
    return r.id;
  }
  return have.verify ?? null;
}
