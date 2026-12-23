import { describe, expect, it } from "vitest";
import { isWeak } from "./weaknet";

describe("weak network", () => {
  it("is data saver, 2G/3G, a slow link or a long round trip", () => {
    expect(isWeak(undefined)).toBe(false);
    expect(isWeak({ effectiveType: "4g", downlink: 10, rtt: 50 })).toBe(false);
    expect(isWeak({ saveData: true })).toBe(true);
    expect(isWeak({ effectiveType: "3g" })).toBe(true);
    expect(isWeak({ effectiveType: "slow-2g" })).toBe(true);
    expect(isWeak({ effectiveType: "4g", downlink: 0.4 })).toBe(true);
    expect(isWeak({ effectiveType: "4g", rtt: 900 })).toBe(true);
  });
});
