// Owner rule (Dec 27 2026): the Super offer shows "more call time" and more messages, never the real numbers
// (30 messages per 12 hours, 2 calls of 5 minutes). Launch checklist (Dec 28 2026): because those limits are real,
// messages are never called unlimited (no unsupported claims), and no "special offer" ribbon without an offer.
import { describe, expect, it } from "vitest";
import { SUPER_TEXT } from "./superPlan";

const NUM = /[0-9۰-۹٠-٩]/;

describe("Super wording", () => {
  for (const [lang, st] of Object.entries(SUPER_TEXT)) {
    it(`${lang}: benefits and upsells show no Super message or call numbers`, () => {
      for (const b of st.benefits) expect(b, b).not.toMatch(NUM);
      expect(st.chatLimitBody).not.toMatch(NUM);
      // the free plan's own numbers may stay in the call upsell; Super's part (after the first sentence) has none
      expect(st.callLimitBody.split(/[.۔]\s*/).slice(1).join(" ")).not.toMatch(NUM);
      expect(st.callLimitBody).not.toMatch(/5 minutes|۵ دقیقه|۵ دقیقې|2 calls|۲ تماس|۲ زنګ/);
    });
  }
  it("messages are described as many more, never unlimited (the server has a limit)", () => {
    expect(SUPER_TEXT.fa.chatLimitBody).toBe("با سوپر برفی می‌توانی خیلی بیشتر پیام بفرستی.");
    expect(SUPER_TEXT.en.chatLimitBody).toMatch(/many more messages/);
    for (const st of Object.values(SUPER_TEXT)) {
      const text = [...st.benefits, st.chatLimitBody, st.sub, st.openSub].join(" ");
      expect(text).not.toMatch(/unlimited messages|بی‌نهایت پیام|بې‌حده پیغام/i);
      expect(st.ribbon).not.toMatch(/special offer|پیشنهاد ویژه|ځانګړې وړاندیز/i);
    }
    expect(SUPER_TEXT.en.benefits).toContain("More call time with Barfi");
    expect(SUPER_TEXT.fa.benefits).toContain("وقت بیشتر برای تماس با برفی");
  });
  it("Barfi is never spelled بارفی", () => {
    expect(JSON.stringify(SUPER_TEXT.fa) + JSON.stringify(SUPER_TEXT.ps)).not.toMatch(/بارفی|بارفي/);
  });
});
