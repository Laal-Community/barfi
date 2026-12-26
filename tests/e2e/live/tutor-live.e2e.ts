// LIVE AI checks against the real api/tutor.ts + the real LLM (run server/api-server.mjs first; PW_LIVE=1).
// Gonka's free tier allows ~6 requests/minute for the whole key, so this file makes exactly 3 LLM calls
// (start, one turn, review) plus one GET, in series. Everything else in the suite uses the mock.
import { test, expect } from "@playwright/test";

const API = process.env.LIVE_API ?? "http://127.0.0.1:4318/api/tutor";
const persian = /[\u0600-\u06FF]/;
const wordCount = (s: string) => s.trim().split(/\s+/).length;

test.describe.configure({ mode: "serial" });
test.skip(!process.env.PW_LIVE, "set PW_LIVE=1 and start server/api-server.mjs");

let token = "";
let history: { role: "learner" | "barfi"; text: string }[] = [];
const notes: unknown[] = [];
export const live: Record<string, unknown> = {};

test("GET: configured, server clock", async ({ request }) => {
  const r = await request.get(API);
  expect(r.ok()).toBe(true);
  const j = await r.json();
  expect(j.configured).toBe(true);
  expect(Math.abs(j.serverNow - Date.now())).toBeLessThan(10_000);
});

test("start (beginner, Dari): English opening line, server-stamped 5-minute deadline", async ({ request }) => {
  const t0 = Date.now();
  const r = await request.post(API, { data: { action: "start", level: "beginner", lang: "fa", name: "Ahmad" }, timeout: 60_000 });
  const ms = Date.now() - t0;
  const j = await r.json();
  console.log("START", r.status(), ms, "ms", JSON.stringify(j.reply));
  expect(r.status(), JSON.stringify(j)).toBe(200);
  expect(j.deadline - j.startedAt).toBe(5 * 60_000);
  expect(j.reply.say.length).toBeGreaterThan(5);
  expect(persian.test(j.reply.say), "spoken line should be English").toBe(false);
  expect(wordCount(j.reply.say)).toBeLessThanOrEqual(45);
  token = j.token;
  history = [{ role: "barfi", text: j.reply.say }];
});

test("turn: grammar mistake is corrected, Dari explanation when asked, reply stays short", async ({ request }) => {
  test.skip(!token, "start failed");
  const text = "Yesterday I goes to school and I eated rice.";
  const t0 = Date.now();
  const r = await request.post(API, { data: { action: "turn", token, history, text, confidence: 0.9, explainIn: "fa", secondsLeft: 250 }, timeout: 60_000 });
  const ms = Date.now() - t0;
  const j = await r.json();
  console.log("TURN", r.status(), ms, "ms", JSON.stringify(j.reply));
  expect(r.status(), JSON.stringify(j)).toBe(200);
  expect(j.reply.correction, "a mistake this obvious must be corrected").toBeTruthy();
  expect(JSON.stringify(j.reply.correction).toLowerCase()).toMatch(/went|ate/);
  expect(j.reply.explain && persian.test(j.reply.explain), "explanation in Dari was asked for").toBe(true);
  expect(wordCount(j.reply.say)).toBeLessThanOrEqual(60);
  notes.push(j.reply.correction);
  history.push({ role: "learner", text }, { role: "barfi", text: j.reply.say });
});

test("review: structured end-of-session feedback", async ({ request }) => {
  test.skip(!token || history.length < 3, "earlier steps failed");
  const t0 = Date.now();
  const r = await request.post(API, { data: { action: "review", token, history, notes }, timeout: 90_000 });
  const ms = Date.now() - t0;
  const j = await r.json();
  console.log("REVIEW", r.status(), ms, "ms", JSON.stringify(j.review));
  expect(r.status(), JSON.stringify(j)).toBe(200);
  const v = j.review;
  expect(typeof v.summary).toBe("string");
  expect(Array.isArray(v.wentWell)).toBe(true);
  expect(Array.isArray(v.corrections) && v.corrections.length).toBeGreaterThan(0);
  expect(v.score).toBeGreaterThanOrEqual(0);
  expect(v.score).toBeLessThanOrEqual(100);
  expect(["beginner", "intermediate", "advanced"]).toContain(v.suggestedLevel);
  expect(v.nextPractice.length).toBeGreaterThan(5);
});

test("security: a forged token is refused (no LLM call)", async ({ request }) => {
  const r = await request.post(API, { data: { action: "turn", token: token ? token.slice(0, -4) + "AAAA" : "x.y", history: [], text: "hi", secondsLeft: 100 } });
  expect([400, 401]).toContain(r.status());
});
