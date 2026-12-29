// Language addresses of the public pages, and that vercel.json serves every one of them.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { allPagePaths, hreflangLinks, pageOfPath, pagePath, prefixedMainPaths } from "./pageRoutes";

describe("page routes", () => {
  it("main language at the plain address, the others under /ps, /en or /fa", () => {
    expect(pagePath("download", "fa")).toBe("download");
    expect(pagePath("download", "ps")).toBe("ps/download");
    expect(pagePath("privacy", "en")).toBe("privacy");
    expect(pagePath("privacy", "fa")).toBe("fa/privacy");
    expect(allPagePaths()).toHaveLength(12);
  });
  it("reads a pathname back", () => {
    expect(pageOfPath("/en/download/")).toEqual({ page: "download", lang: "en" });
    expect(pageOfPath("/super/index.html")).toEqual({ page: "super", lang: "fa" });
    expect(pageOfPath("/ps/learn")).toBeNull();
    expect(pageOfPath("/download/x")).toBeNull();
  });
  it("hreflang lists every language and x-default", () => {
    const h = hreflangLinks("super", "https://x.test");
    expect(h).toContain('hreflang="ps" href="https://x.test/ps/super"');
    expect(h).toContain('hreflang="x-default" href="https://x.test/super"');
  });
  it("vercel.json serves every language address and redirects the prefixed main language", () => {
    const v = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));
    for (const { path } of allPagePaths()) {
      expect(v.rewrites).toContainEqual({ source: `/${path}`, destination: `/${path}/index.html` });
      expect(v.rewrites).toContainEqual({ source: `/${path}/`, destination: `/${path}/index.html` });
    }
    for (const { from, to } of prefixedMainPaths()) expect(v.redirects).toContainEqual({ source: `/${from}`, destination: `/${to}`, permanent: true });
  });
});
