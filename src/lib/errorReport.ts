// Error monitoring without a third-party service: crashes in the app are sent to Supabase through the
// log_client_error() RPC (supabase/migrations/0014_client_errors.sql) and listed on the admin page.
//   * Off when Supabase is not configured (the offline-only build), and it switches itself off for the session if the
//     server has no log_client_error yet (migration not run).
//   * Debounced and deduplicated: one error is sent at most once a minute, at most 20 reports a session, in a batch a
//     couple of seconds after the first one, so a crash loop cannot flood the server or the learner's data plan.
//   * No personal data beyond the user id the server reads from the session itself: the route is the path and the
//     in-app view only (no query, no invite code, no profile id), and email addresses, long tokens, ids and URLs'
//     query strings are removed from messages and stacks before sending.
// The browser parts (window listeners, the RPC) sit in initErrorReporting(); everything else is pure and tested.
import { cloudEnabled, getSupabase } from "./supabase";
import { isNative } from "./platform";
import { isMissingFunction } from "./admin";

export type ErrorSource = "onerror" | "unhandledrejection" | "react";
export interface ErrorReport {
  message: string; stack: string | null; route: string | null; version: string; platform: "web" | "android";
  userAgent: string | null; source: ErrorSource;
}

export const MAX_MESSAGE = 500;
export const MAX_STACK = 4000;
export const DEDUPE_MS = 60_000;
export const MAX_PER_SESSION = 20;
export const FLUSH_MS = 2_000;

/** Removes what could identify someone or unlock something: emails, JWTs and long tokens, uuids, query strings. */
export function scrub(text: string): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "<email>")
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "<jwt>")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "<id>")
    .replace(/(https?:\/\/[^\s?#)]+)\?[^\s#)]*/g, "$1?…")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, (m) => (/^[a-z]+$/i.test(m) ? m : "<token>"));
}

/** The page as a route without anything personal: the path, plus ?view= when the app uses it. */
export function safeRoute(pathname: string, search: string): string {
  const path = pathname.replace(/\/i\/[^/]+/, "/i/:code").slice(0, 120) || "/";
  const view = new URLSearchParams(search).get("view");
  return view && /^[a-z-]{1,20}$/.test(view) ? `${path}?view=${view}` : path;
}

/** Errors that say nothing useful about Barfi: cross-origin "Script error.", browser extensions, benign layout noise. */
export function ignorable(message: string, stack: string | null): boolean {
  if (!message.trim()) return true;
  if (/^Script error\.?$/i.test(message.trim()) && !stack) return true;
  if (/ResizeObserver loop (limit exceeded|completed with undelivered notifications)/i.test(message)) return true;
  if (/(chrome|moz|safari(-web)?)-extension:\/\//i.test(`${message}\n${stack ?? ""}`)) return true;
  if (/^AbortError\b|The (user aborted a|operation was aborted)/i.test(message)) return true;
  return false;
}

/** What an unknown thrown value says, and its stack (both cut and scrubbed). */
export function describeError(err: unknown): { message: string; stack: string | null } {
  let message: string, stack: string | null = null;
  if (err instanceof Error) { message = `${err.name}: ${err.message}`; stack = err.stack ?? null; }
  else if (typeof err === "string") message = err;
  else { try { message = JSON.stringify(err) ?? String(err); } catch { message = String(err); } }
  return { message: scrub(message).slice(0, MAX_MESSAGE), stack: stack ? scrub(stack).slice(0, MAX_STACK) : null };
}

/** The key two reports of the same error share in this session: message and the first frame of the stack. */
export const dedupeKey = (r: Pick<ErrorReport, "message" | "stack" | "source">) =>
  `${r.source}|${r.message}|${(r.stack ?? "").split("\n").find((l) => /\bat\b|@/.test(l))?.trim() ?? ""}`;

export interface Reporter {
  report(r: ErrorReport): void;
  /** Sends what is queued now (also runs FLUSH_MS after the first queued report). */
  flush(): Promise<void>;
  readonly sent: number;
  readonly disabled: boolean;
}

/**
 * The debounce/dedupe core, with its clock, timer and sender passed in. `send` answers "missing" when the server has no
 * log_client_error (then reporting stops for the session); any other failure is ignored.
 */
export function createReporter(opts: {
  send(r: ErrorReport): Promise<"ok" | "missing" | "error">;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
}): Reporter {
  const now = opts.now ?? Date.now, setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const lastSent = new Map<string, number>();
  let queue: ErrorReport[] = [], sent = 0, disabled = false, timer = false;
  let sending: Promise<void> | null = null;

  const drain = async () => {
    while (queue.length && !disabled) {
      const r = queue.shift()!;
      let res: "ok" | "missing" | "error";
      try { res = await opts.send(r); } catch { res = "error"; }
      if (res === "missing") { disabled = true; queue = []; }
    }
  };
  // One sender at a time; a flush while one runs waits for it (it also sends what was queued meanwhile).
  const flush = (): Promise<void> => {
    timer = false;
    sending ??= drain().finally(() => { sending = null; });
    return sending;
  };

  return {
    report(r) {
      if (disabled || ignorable(r.message, r.stack)) return;
      const key = dedupeKey(r), t = now(), last = lastSent.get(key);
      if (last !== undefined && t - last < DEDUPE_MS) return;
      if (sent >= MAX_PER_SESSION) return;
      lastSent.set(key, t); sent++;
      queue.push(r);
      if (!timer) { timer = true; setTimer(() => void flush(), FLUSH_MS); }
    },
    flush,
    get sent() { return sent; },
    get disabled() { return disabled; },
  };
}

// ---------- in the app ----------
let reporter: Reporter | null = null;

/** Report an error caught somewhere (the React error boundary uses this). Does nothing until reporting is on. */
export function reportError(err: unknown, source: ErrorSource = "react"): void {
  if (!reporter || typeof window === "undefined") return;
  const { message, stack } = describeError(err);
  reporter.report({
    message, stack, source,
    route: safeRoute(location.pathname, location.search),
    version: typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "",
    platform: platformNow,
    userAgent: (navigator.userAgent ?? "").slice(0, 300) || null,
  });
}
let platformNow: "web" | "android" = "web";

/** Listen for uncaught errors and rejected promises, and send them through Supabase. Safe to call more than once. */
export async function initErrorReporting(): Promise<void> {
  if (reporter || typeof window === "undefined") return;
  if (!cloudEnabled) return;
  platformNow = isNative() ? "android" : "web";
  reporter = createReporter({
    async send(r) {
      const sb = await getSupabase();
      if (!sb) return "missing";
      const { error } = await sb.rpc("log_client_error", {
        p_message: r.message, p_stack: r.stack, p_route: r.route, p_version: r.version,
        p_platform: r.platform, p_user_agent: r.userAgent, p_source: r.source,
      });
      return !error ? "ok" : isMissingFunction(error) ? "missing" : "error";
    },
  });
  window.addEventListener("error", (e: ErrorEvent) => {
    // A failed <img> or <script> load also fires "error", without a message: not a crash.
    if (!e.message && !e.error) return;
    reportError(e.error ?? e.message, "onerror");
  });
  window.addEventListener("unhandledrejection", (e: PromiseRejectionEvent) => reportError(e.reason, "unhandledrejection"));
}
