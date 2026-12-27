import { describe, expect, it } from "vitest";
import { gisAllowed, GIS_ORIGINS, makeNonce } from "./googleIdentity";

describe("Google Identity Services sign-in", () => {
  it("runs only when switched on, with a client ID, on an authorized origin", () => {
    expect(gisAllowed("https://barfiaf.vercel.app", "on", "id")).toBe(true);
    expect(gisAllowed("https://barfiaf.vercel.app", "off", "id")).toBe(false);
    expect(gisAllowed("https://barfiaf.vercel.app", undefined, "id")).toBe(false);
    expect(gisAllowed("https://barfiaf.vercel.app", "on", "")).toBe(false);
    expect(gisAllowed("https://localhost", "on", "id")).toBe(false); // the Android WebView keeps its Custom Tab flow
    expect(gisAllowed("https://example.com", "on", "id")).toBe(false);
    expect(GIS_ORIGINS).toContain("https://barfiaf.vercel.app");
  });

  it("gives Google the SHA-256 of the nonce Supabase checks", async () => {
    const { raw, hashed } = await makeNonce();
    expect(raw).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)));
    expect(hashed).toBe(Array.from(d, (b) => b.toString(16).padStart(2, "0")).join(""));
    expect((await makeNonce()).raw).not.toBe(raw);
  });
});
