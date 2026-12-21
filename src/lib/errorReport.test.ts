// Client error reporting (lib/errorReport.ts): scrubbing, safe routes, noise filtering, and the debounce/dedupe core.
import { describe, expect, it } from "vitest";
import { createReporter, dedupeKey, describeError, ignorable, safeRoute, scrub, DEDUPE_MS, FLUSH_MS, MAX_PER_SESSION, MAX_MESSAGE, type ErrorReport } from "./errorReport";

const rep = (message: string, extra: Partial<ErrorReport> = {}): ErrorReport => ({
  message, stack: "TypeError: x\n    at f (https://barfiaf.vercel.app/assets/index-abc.js:1:2)", route: "/", version: "0.18.0",
  platform: "web", userAgent: "UA", source: "onerror", ...extra,
});

describe("scrub", () => {
  it("removes emails, JWTs, uuids, long tokens and query strings", () => {
    const s = scrub("user a.b+c@example.com token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijk id 0f8fad5b-d9cb-469f-a165-70867728950e at https://x.test/p?code=secret#h key tok_X9fake0123456789abcdef0123456789abc");
    expect(s).not.toMatch(/example\.com|eyJ|0f8fad5b|secret|tok_X9fake/);
    expect(s).toContain("<email>");
    expect(s).toContain("<jwt>");
    expect(s).toContain("<id>");
    expect(s).toContain("https://x.test/p?…");
    expect(s).toContain("<token>");
  });
  it("keeps ordinary text", () => {
    expect(scrub("TypeError: Cannot read properties of undefined (reading 'map')")).toBe("TypeError: Cannot read properties of undefined (reading 'map')");
  });
});

describe("safeRoute", () => {
  it("keeps the path and the in-app view only", () => {
    expect(safeRoute("/", "?view=profile&u=0f8fad5b-d9cb-469f-a165-70867728950e")).toBe("/?view=profile");
    expect(safeRoute("/", "?code=abc")).toBe("/");
    expect(safeRoute("/i/AB12CD", "")).toBe("/i/:code");
    expect(safeRoute("/", "?view=<script>")).toBe("/");
  });
});

describe("ignorable", () => {
  it("skips noise", () => {
    expect(ignorable("Script error.", null)).toBe(true);
    expect(ignorable("ResizeObserver loop limit exceeded", null)).toBe(true);
    expect(ignorable("x", "at chrome-extension://abc/content.js:1")).toBe(true);
    expect(ignorable("AbortError: The user aborted a request.", null)).toBe(true);
    expect(ignorable("", null)).toBe(true);
    expect(ignorable("TypeError: x is undefined", "at f")).toBe(false);
  });
});

describe("describeError", () => {
  it("reads Errors, strings and other values, cut to length", () => {
    expect(describeError(new TypeError("bad")).message).toBe("TypeError: bad");
    expect(describeError("plain").message).toBe("plain");
    expect(describeError({ code: 1 }).message).toBe('{"code":1}');
    expect(describeError("x".repeat(2000)).message).toHaveLength(MAX_MESSAGE);
    expect(describeError(new Error("mail me@x.com")).message).toBe("Error: mail <email>");
  });
});

function harness(result: "ok" | "missing" | "error" = "ok") {
  let t = 0;
  const timers: (() => void)[] = [], sent: ErrorReport[] = [];
  const r = createReporter({
    send: async (x) => { sent.push(x); return result; },
    now: () => t,
    setTimer: (fn, ms) => { expect(ms).toBe(FLUSH_MS); timers.push(fn); },
  });
  return { r, sent, timers, tick: (ms: number) => { t += ms; }, fire: async () => { timers.splice(0).forEach((f) => f()); await r.flush(); } };
}

describe("createReporter", () => {
  it("batches reports and sends them after the debounce", async () => {
    const h = harness();
    h.r.report(rep("A")); h.r.report(rep("B"));
    expect(h.sent).toHaveLength(0);
    expect(h.timers).toHaveLength(1);
    await h.fire();
    expect(h.sent.map((x) => x.message)).toEqual(["A", "B"]);
  });
  it("sends one error at most once a minute", async () => {
    const h = harness();
    h.r.report(rep("A")); h.r.report(rep("A")); h.tick(DEDUPE_MS - 1); h.r.report(rep("A"));
    await h.fire();
    expect(h.sent).toHaveLength(1);
    h.tick(2); h.r.report(rep("A"));
    await h.fire();
    expect(h.sent).toHaveLength(2);
  });
  it("stops after MAX_PER_SESSION reports", async () => {
    const h = harness();
    for (let i = 0; i < MAX_PER_SESSION + 10; i++) h.r.report(rep(`E${i}`));
    await h.fire();
    expect(h.sent).toHaveLength(MAX_PER_SESSION);
  });
  it("switches itself off when the server has no log_client_error", async () => {
    const h = harness("missing");
    h.r.report(rep("A")); h.r.report(rep("B"));
    await h.fire();
    expect(h.sent).toHaveLength(1);
    expect(h.r.disabled).toBe(true);
    h.r.report(rep("C"));
    await h.fire();
    expect(h.sent).toHaveLength(1);
  });
  it("ignores noise", async () => {
    const h = harness();
    h.r.report(rep("Script error.", { stack: null }));
    await h.fire();
    expect(h.sent).toHaveLength(0);
  });
  it("tells errors apart by message and first frame", () => {
    expect(dedupeKey(rep("A"))).toBe(dedupeKey(rep("A")));
    expect(dedupeKey(rep("A"))).not.toBe(dedupeKey(rep("A", { stack: "E\n at g (x.js:9:9)" })));
  });
});
