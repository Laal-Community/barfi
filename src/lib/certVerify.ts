// Certificate verification: every certificate the app makes gets a public verification id from the server
// (public.certificate_issue, supabase/migrations/0023_certificate_verification.sql), registered lazily the first time
// the certificate is shown while the learner is signed in and online. The certificate then carries the verify link
// (https://barfiaf.vercel.app/verify/<ID>) and a QR code for it; anyone can open the link without signing in
// (public/verify/index.html). Offline or signed out, the certificate is made exactly as before, without the link, and
// gets it the next time it is shown online. Certificates made before this existed are registered the same way.

/**
 * WHO GETS VERIFICATION. The ONE switch: "everyone" (every certificate) or "super" (only while the learner has Barfi
 * Super; others get the certificate as before, without the link and QR code). Nothing else needs changing.
 */
export const CERT_VERIFY_FOR: "everyone" | "super" = "everyone";

/** Does this learner's certificate get a verify link and QR code? `isSuper` = Super OR Barfi Plus (paid perks). */
export const certVerifyOn = (isSuper: boolean, mode: "everyone" | "super" = CERT_VERIFY_FOR) => mode === "everyone" || isSuper;

export const VERIFY_SITE = "https://barfiaf.vercel.app";
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const ID_RE = new RegExp(`^[${ALPHABET}]{16}$`);

/** The 16 characters of an id typed any way (dashes, spaces, lower case, Persian digits, a pasted link), or null. */
export function normVerifyId(input: string | null | undefined): string | null {
  const latin = String(input ?? "").replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  const c = latin.replace(/^.*\/verify\//i, "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return ID_RE.test(c) ? c : null;
}
/** K7QM3XRT9PWDHB2F → K7QM-3XRT-9PWD-HB2F */
export const prettyVerifyId = (id: string) => (normVerifyId(id) ?? id).match(/.{1,4}/g)!.join("-");
/** The public page for a certificate. */
export const verifyUrl = (id: string, site = VERIFY_SITE) => `${site}/verify/${prettyVerifyId(id)}`;
/** The same address without "https://", as printed on the certificate. */
export const verifyUrlShort = (id: string) => verifyUrl(id).replace(/^https:\/\//, "");

// ---- registering ----------------------------------------------------------------------------------------------------
export interface IssueInput {
  trackKey: string;
  /** The number printed on the certificate (BRF-XXXX-XXXX). */
  certNo: string;
  day: string;
  name: string;
  names: { fa: string; ps: string; en: string };
  /** The track's final exam ids (the server checks them against the saved progress). */
  finals: string[];
}
export type IssueResult = { id: string; revoked: boolean } | "not_earned" | "offline" | "missing" | null;
export type IssueCall = (args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>;

const isMissing = (e: { code?: string; message?: string }) => e.code === "42883" || e.code === "PGRST202" || /could not find the function|schema cache/i.test(e.message ?? "");

/** Register (or update the name of) a certificate. `call` is the RPC (the app's Supabase client, or a stub). */
export async function issueCertificate(input: IssueInput, call: IssueCall): Promise<IssueResult> {
  try {
    const { data, error } = await call({
      p_track_key: input.trackKey, p_cert_no: /^BRF-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test(input.certNo) ? input.certNo : null,
      p_day: input.day, p_name: input.name.trim().slice(0, 60), p_names: input.names, p_finals: input.finals,
    });
    if (error) return isMissing(error) ? "missing" : /not_earned/.test(error.message ?? "") ? "not_earned" : null;
    const r = data as { id?: unknown; revoked?: unknown } | null;
    const id = normVerifyId(typeof r?.id === "string" ? r.id : "");
    return id ? { id, revoked: r?.revoked === true } : null;
  } catch { return "offline"; }
}

/** The app's RPC, or null when there is no cloud or nobody is signed in. */
export async function appIssueCall(): Promise<IssueCall | null> {
  const { getSupabase, useCloud } = await import("./supabase");
  const sb = await getSupabase();
  if (!sb || !useCloud.getState().user) return null;
  return (args) => sb.rpc("certificate_issue", args);
}
