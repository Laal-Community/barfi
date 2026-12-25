// Pulling text out of model answers: reasoning models' thinking is removed and the first JSON object is found even
// when it is wrapped in ``` fences or a sentence.

/** Reasoning models may put their thinking in <think>…</think> (or start with it unopened); the learner never sees it. */
export const stripThinking = (s: string) => s.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^[\s\S]*?<\/think>/i, "").trim();

/** The outermost balanced {...} in a model's answer, parsed; null when there is none or it does not parse. */
export function extractJson(text: string): unknown {
  const s = stripThinking(text).replace(/```(?:json)?/gi, "");
  let start = s.indexOf("{");
  while (start >= 0) {
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < s.length; i++) {
      const c = s[i];
      if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === "\"") inStr = false; continue; }
      if (c === "\"") inStr = true;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) {
        try { return JSON.parse(s.slice(start, i + 1)); } catch { break; }
      }
    }
    start = s.indexOf("{", start + 1);
  }
  return null;
}
