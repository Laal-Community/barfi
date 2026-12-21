// Server-side error logging for the Vercel functions: a failure is recorded in public.client_errors through
// log_client_error() (supabase/migrations/0014_client_errors.sql), the same table the app reports crashes to, so the
// admin page's Errors tab shows both. Only when SUPABASE_SERVICE_ROLE_KEY is set; never throws and never waits long,
// so a logging problem can never break the request it is about. No learner data is sent: only what failed and where.

type Env = Record<string, string | undefined>;

/** Barfi's Supabase project (public, the same URL as .env.production); SUPABASE_URL overrides it. */
const DEFAULT_SUPABASE_URL = "https://nrtferunhimpklnshqtk.supabase.co";
const TIMEOUT_MS = 1500;

export interface ServerError { source: string; message: string; stack?: string | null; route?: string }

/** The request log_client_error expects, or null when logging is off (no service key). */
export function serverErrorRequest(e: ServerError, env: Env): { url: string; init: RequestInit } | null {
  const key = (env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!key) return null;
  const base = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, "");
  const headers: Record<string, string> = { apikey: key, "content-type": "application/json" };
  if (key.startsWith("eyJ")) headers.authorization = `Bearer ${key}`;
  return {
    url: `${base}/rest/v1/rpc/log_client_error`,
    init: {
      method: "POST",
      headers,
      body: JSON.stringify({
        p_message: e.message.slice(0, 500),
        p_stack: e.stack ? e.stack.slice(0, 4000) : null,
        p_route: (e.route ?? `/${e.source}`).slice(0, 200),
        p_version: (env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || null,
        p_platform: "server",
        p_user_agent: null,
        p_source: e.source.slice(0, 40),
      }),
    },
  };
}

/** Record a server failure; resolves to true when it was stored. */
export async function logServerError(e: ServerError, env: Env = process.env, f: typeof fetch = fetch): Promise<boolean> {
  const req = serverErrorRequest(e, env);
  if (!req) return false;
  try {
    const r = await f(req.url, { ...req.init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return r.ok;
  } catch {
    return false;
  }
}
