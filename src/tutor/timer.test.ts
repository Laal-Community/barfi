// The five-minute clock reads the server deadline, never an interval count.
import { describe, expect, it } from "vitest";
import { SESSION_SECONDS, formatClock, offsetFrom, progress, remainingMs } from "./timer";

describe("tutor timer", () => {
  const start = 1_000_000, deadline = start + SESSION_SECONDS * 1000;
  it("counts down from exactly five minutes", () => {
    expect(remainingMs(deadline, 0, start)).toBe(300_000);
    expect(formatClock(remainingMs(deadline, 0, start))).toBe("5:00");
    expect(formatClock(remainingMs(deadline, 0, start + 55_500))).toBe("4:05");
  });
  it("stays right after time in the background (no ticks needed)", () => {
    // the app slept for 3 minutes: one read afterwards gives the true remaining time
    expect(remainingMs(deadline, 0, start + 180_000)).toBe(120_000);
    expect(remainingMs(deadline, 0, start + 999_999)).toBe(0);
    expect(formatClock(0)).toBe("0:00");
  });
  it("uses the server offset, so a wrong phone clock does not matter", () => {
    // phone clock is 10 minutes behind the server
    const device = start - 600_000;
    const offset = offsetFrom({ serverNow: start, sentAt: device - 100, receivedAt: device + 100 });
    expect(offset).toBe(600_000);
    expect(Math.round(remainingMs(deadline, offset, device + 100) / 1000)).toBe(300);
  });
  it("rounds up so 0:00 only shows when time is really up", () => {
    expect(formatClock(1)).toBe("0:01");
    expect(progress(start, deadline, 0, start + 150_000)).toBeCloseTo(0.5);
    expect(progress(start, deadline, 0, start + 400_000)).toBe(1);
  });
});
