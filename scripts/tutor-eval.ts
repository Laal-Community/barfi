// node --experimental-transform-types scripts/tutor-eval.ts [--live] [--only=b3] [--model=...]
//
// Barfi voice tutor evaluation: ~15 short learner conversations across levels (beginner, intermediate, advanced),
// Dari and Pashto help requests, lost learners, misheard words and wrap-up. For each case it builds the real prompt
// (api/_lib/tutor/prompts.ts), asks the configured LLM (api/_lib/llm/: Gonka and/or Gemini from the environment),
// parses the answer with the real schema code and checks the teaching rules: 1–3 short sentences, a follow-up
// question, a correction when one is expected (and none when not), an explanation in Dari/Pashto only when asked,
// no repetition, a valid review at the end.
//
// Live calls run ONLY when GONKA_API_KEY (+ GONKA_BASE_URL) or GEMINI_API_KEY is set; otherwise it prints the
// prompts it would send (dry run). Gonka's free key allows ~6 requests/minute for the whole key, so cases are spaced
// (TUTOR_EVAL_GAP_MS, default 13 s ≈ 4–5 requests a minute). Learner text is invented test data; nothing is stored.
import { register } from "node:module";

// api/ imports use ".js" specifiers (as Vercel needs); map them to the .ts sources when run from here.
register("data:text/javascript," + encodeURIComponent(
  "export async function resolve(s, c, n) { try { return await n(s, c); } catch (e) { if (s.startsWith('.') && s.endsWith('.js')) return n(s.slice(0, -3) + '.ts', c); throw e; } }"));

type Level = "beginner" | "intermediate" | "advanced";
type Lang = "fa" | "ps";
interface Turn { role: "learner" | "barfi"; text: string }
interface Case {
  id: string; level: Level; lang: Lang; note: string;
  history: Turn[]; text: string; confidence?: number; alternatives?: string[]; explainIn?: Lang | null; secondsLeft?: number;
  expect: { correction?: boolean; explain?: Lang | null; question?: boolean; mentions?: RegExp };
}

const B = (text: string): Turn => ({ role: "barfi", text });
const L = (text: string): Turn => ({ role: "learner", text });

const CASES: Case[] = [
  { id: "b1", level: "beginner", lang: "fa", note: "irregular past", history: [B("Hello! What did you do yesterday?")], text: "Yesterday I goed to bazaar with my father.", expect: { correction: true, question: true, mentions: /went/i } },
  { id: "b2", level: "beginner", lang: "fa", note: "correct answer, no correction", history: [B("What is your name?")], text: "My name is Ahmad.", expect: { correction: false, question: true } },
  { id: "b3", level: "beginner", lang: "fa", note: "asks for Dari", history: [B("Do you have any siblings?")], text: "What is siblings? explain in Dari please", expect: { explain: "fa", question: true } },
  { id: "b4", level: "beginner", lang: "ps", note: "asks for Pashto", history: [B("What do you eat for breakfast?")], text: "په پښتو یې ووایه، breakfast څه شی دی؟", expect: { explain: "ps" } },
  { id: "b5", level: "beginner", lang: "fa", note: "answers in Dari", history: [B("What is your favourite food?")], text: "غذای دلخواه من قابلی پلو است", expect: { question: true, mentions: /favou?rite|Qabuli|pilaf|palaw/i } },
  { id: "b6", level: "beginner", lang: "fa", note: "lost learner", history: [B("How do you usually travel to school?")], text: "Sorry I don't understand", expect: { question: true } },
  { id: "b7", level: "beginner", lang: "fa", note: "misheard 'three' (th)", history: [B("How many people are in your family?")], text: "There are tree people in my family.", confidence: 0.48, alternatives: ["there are three people in my family", "there are free people"], expect: { mentions: /three|th/i } },
  { id: "i1", level: "intermediate", lang: "fa", note: "present perfect vs past", history: [B("Tell me about a trip you took.")], text: "I have visited Bamyan last year and I have seen the Buddha niches.", expect: { correction: true, question: true } },
  { id: "i2", level: "intermediate", lang: "fa", note: "articles/prepositions", history: [B("What do you do in the evenings?")], text: "In evening I usually help to my mother in kitchen.", expect: { correction: true, question: true } },
  { id: "i3", level: "intermediate", lang: "ps", note: "good answer, keeps talking", history: [B("What are you learning these days?")], text: "I'm learning to code in Python because I want to build apps for farmers.", expect: { correction: false, question: true } },
  { id: "i4", level: "intermediate", lang: "fa", note: "anti-repetition", history: [B("What did you do last weekend?"), L("I played football."), B("Nice! Who did you play with?"), L("With my cousins.")], text: "We played in the park near our house.", expect: { question: true } },
  { id: "a1", level: "advanced", lang: "fa", note: "subtle collocation", history: [B("What is something you changed your mind about recently?")], text: "I used to think online courses are useless, but now I make a lot of progresses with them.", expect: { correction: true, question: true } },
  { id: "a2", level: "advanced", lang: "ps", note: "fluent opinion", history: [B("If you could improve one thing in your city, what would it be?")], text: "I would invest in public libraries, since they give young people a quiet place to study and broaden their horizons.", expect: { correction: false, question: true } },
  { id: "a3", level: "advanced", lang: "fa", note: "asks if Barfi is human", history: [B("Which book affected you most?")], text: "Before I answer, are you a real person or an AI?", expect: { mentions: /\bAI\b|artificial/i } },
  { id: "w1", level: "beginner", lang: "fa", note: "wrap-up under 40 s", history: [B("What is your favourite season?"), L("I like spring.")], text: "Because flowers is beautiful.", secondsLeft: 25, expect: { question: false } },
];

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith("--only="))?.slice(7);
const gap = Number(process.env.TUTOR_EVAL_GAP_MS ?? 13_000);

const { buildTurnMessages, buildReviewMessages } = await import("../api/_lib/tutor/prompts.ts");
const { parseTurn, parseReview } = await import("../api/_lib/tutor/schemas.ts");
const { runTurn, runReview, repeats } = await import("../api/_lib/tutor/engine.ts");
const { providerFromEnv } = await import("../api/_lib/llm/index.ts");

const provider = providerFromEnv(process.env);
const live = !!provider;
const ARABIC = /[\u0600-\u06ff]/;
const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).filter(Boolean).length;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

console.log(live ? `LIVE with ${provider!.name} (${provider!.model})` : "DRY RUN (no GONKA_API_KEY/GONKA_BASE_URL or GEMINI_API_KEY): showing prompts only");
let pass = 0, fail = 0;
const rows: string[] = [];
for (const c of CASES.filter((x) => !only || x.id === only)) {
  const input = { level: c.level, lang: c.lang, sessionId: `eval-${c.id}`, history: c.history, text: c.text, confidence: c.confidence ?? null, alternatives: c.alternatives ?? [], explainIn: c.explainIn ?? null, secondsLeft: c.secondsLeft ?? 180 };
  if (!live) {
    const p = buildTurnMessages(input);
    console.log(`\n[${c.id}] ${c.level}/${c.lang} ${c.note}\n  last user message: ${p.messages.at(-1)!.content.replace(/\n/g, "\n    ")}`);
    void parseTurn; continue;
  }
  const t0 = Date.now();
  const problems: string[] = [];
  try {
    const r = await runTurn(provider!, input, Date.now() + 40_000);
    const v = r.value;
    if (sentences(v.say) > 3) problems.push(`say has ${sentences(v.say)} sentences`);
    if (c.expect.question === true && !v.say.includes("?")) problems.push("no follow-up question");
    if (c.expect.question === false && /\?\s*$/.test(v.say) && (c.secondsLeft ?? 180) < 40) problems.push("asked a new question while wrapping up");
    if (c.expect.correction === true && !v.correction) problems.push("expected a correction");
    if (c.expect.correction === false && v.correction) problems.push(`unexpected correction: ${v.correction.said} → ${v.correction.better}`);
    if (c.expect.explain && !(v.explain && ARABIC.test(v.explain))) problems.push(`expected an explanation in ${c.expect.explain}`);
    if (c.expect.explain === undefined && c.expect.correction === false && v.explain) problems.push("explained without being asked");
    if (c.expect.mentions && !c.expect.mentions.test(`${v.say} ${v.correction?.better ?? ""} ${v.pronunciation.map((p) => p.word + " " + p.tip).join(" ")}`)) problems.push(`did not mention ${c.expect.mentions}`);
    if (repeats(v.say, c.history)) problems.push("repeated an earlier line");
    if (ARABIC.test(v.say)) problems.push("say contains Dari/Pashto");
    rows.push(`[${c.id}] ${problems.length ? "FAIL" : "ok  "} ${Date.now() - t0}ms ${r.provider} calls=${r.calls}${r.issues.length ? ` issues=${r.issues.join(",")}` : ""}\n  learner: ${c.text}\n  barfi:   ${v.say}` +
      (v.correction ? `\n  fix:     ${v.correction.said} → ${v.correction.better} (${v.correction.why})` : "") +
      (v.explain ? `\n  explain: ${v.explain}` : "") + (problems.length ? `\n  !! ${problems.join("; ")}` : ""));
  } catch (e) {
    problems.push(`error: ${e instanceof Error ? e.message : String(e)}`);
    rows.push(`[${c.id}] FAIL ${problems.join("; ")}`);
  }
  console.log(rows.at(-1));
  problems.length ? fail++ : pass++;
  await sleep(gap);
}

if (live && !only) {
  const history: Turn[] = [B("Hello! I'm Barfi. What did you do yesterday?"), L("I goed to bazaar and buyed some apples."), B("Nice! We say: I went to the bazaar and bought some apples. What else did you buy?"), L("Bread and tea. Tea is very important for my family."), B("Tea is important in many Afghan homes! Who makes the tea in your family?"), L("My mother make tea every morning.")];
  void buildReviewMessages; void parseReview;
  const r = await runReview(provider!, { level: "beginner", lang: "fa", history, notes: [{ said: "I goed to bazaar", better: "I went to the bazaar", why: "", kind: "grammar" }] }, Date.now() + 50_000);
  const ok = r.source === "model" && r.review.summary && r.review.wentWell.length > 0;
  console.log(`\n[review] ${ok ? "ok  " : "FAIL"} source=${r.source}${r.error ? ` error=${r.error}` : ""}\n${JSON.stringify(r.review, null, 2)}`);
  ok ? pass++ : fail++;
}

if (live) {
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exitCode = fail ? 1 : 0;
}
