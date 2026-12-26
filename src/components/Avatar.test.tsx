// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Avatar, COUNTS, DEFAULT_AVATAR, PALETTE, isHex, randomAvatar } from "./Avatar";
import { UI } from "../i18n/ui";

describe("Avatar parts", () => {
  it("draws every eye, smile, glasses, jewellery and pattern option", () => {
    for (const part of ["eyes", "mouth", "glasses", "jewel", "bgArt"] as const) {
      for (let i = 0; i < COUNTS[part]; i++) {
        const svg = renderToStaticMarkup(<Avatar a={{ ...DEFAULT_AVATAR, [part]: i }} />);
        expect(svg).toContain("<svg");
      }
    }
  });

  it("names every option in both languages", () => {
    for (const lang of ["fa", "ps"] as const) {
      const t = UI[lang];
      expect(t.eyeNames).toHaveLength(COUNTS.eyes);
      expect(t.mouthNames).toHaveLength(COUNTS.mouth);
      expect(t.glassesNames).toHaveLength(COUNTS.glasses);
      expect(t.jewelNames).toHaveLength(COUNTS.jewel);
      expect(t.bgArtNames).toHaveLength(COUNTS.bgArt);
    }
  });

  it("uses a custom background colour only when it is a plain #rrggbb", () => {
    expect(isHex("#12abEF")).toBe(true);
    expect(isHex("red")).toBe(false);
    expect(isHex("#123\" onload=\"x")).toBe(false);
    expect(renderToStaticMarkup(<Avatar a={{ ...DEFAULT_AVATAR, bgHex: "#112233" }} />)).toContain("#112233");
    expect(renderToStaticMarkup(<Avatar a={{ ...DEFAULT_AVATAR, bgHex: "url(x)" }} />)).not.toContain("url(x)");
  });

  it("random avatars stay inside the ranges", () => {
    for (let n = 0; n < 200; n++) {
      const a = randomAvatar();
      expect(a.eyes).toBeLessThan(COUNTS.eyes);
      expect(a.glasses).toBeLessThan(COUNTS.glasses);
      expect(a.jewel!).toBeLessThan(COUNTS.jewel);
      expect(a.bg).toBeLessThan(PALETTE.bg.length);
    }
  });
});
