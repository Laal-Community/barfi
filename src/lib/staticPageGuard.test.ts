import { describe, expect, it } from "vitest";
import { staticPageOf } from "./staticPageGuard";

describe("staticPageOf", () => {
  it("knows the website's own pages", () => {
    expect(staticPageOf("/download")).toBe("download");
    expect(staticPageOf("/download/")).toBe("download");
    expect(staticPageOf("/privacy")).toBe("privacy");
    expect(staticPageOf("/terms/")).toBe("terms");
    expect(staticPageOf("/barfi/download", "/barfi/")).toBe("download");
    expect(staticPageOf("/ps/download/")).toBe("ps/download");
    expect(staticPageOf("/fa/privacy")).toBe("fa/privacy");
    expect(staticPageOf("/super")).toBe("super");
  });
  it("leaves the app's own addresses alone", () => {
    expect(staticPageOf("/")).toBeNull();
    expect(staticPageOf("/downloads")).toBeNull();
    expect(staticPageOf("/learn/download")).toBeNull();
    expect(staticPageOf("/index.html")).toBeNull();
  });
});
