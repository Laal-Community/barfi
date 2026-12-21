import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { preloadLinks, splashChunks, SPLASH_PRELOAD_MARK } from "./splashPreload";
import { SPLASH_FACES, SPLASH_GLB } from "../splash/splash";
import { FACE_SETS } from "../three/faces";

const HTML = readFileSync(join(__dirname, "..", "..", "index.html"), "utf8");
const head = HTML.slice(0, HTML.indexOf("</head>"));

describe("splash preload", () => {
  it("modulepreloads the splash scene and what it imports (three.js), never the entry", () => {
    const bundle = {
      "assets/index-a.js": { type: "chunk" as const, fileName: "assets/index-a.js", isEntry: true, imports: ["assets/three-b.js"] },
      "assets/splashScene-c.js": { type: "chunk" as const, fileName: "assets/splashScene-c.js", facadeModuleId: "/x/src/splash/splashScene.ts", imports: ["assets/three-b.js", "assets/index-a.js"] },
      "assets/three-b.js": { type: "chunk" as const, fileName: "assets/three-b.js", imports: [] },
    };
    expect(splashChunks(bundle)).toEqual(["assets/splashScene-c.js", "assets/three-b.js"]);
    expect(preloadLinks(["assets/x.js"], "/")).toBe('<link rel="modulepreload" href="/assets/x.js" crossorigin fetchpriority="high">');
  });
  it("preloads the model and every face the splash uses at the very top of the head, with high priority", () => {
    expect(head).toContain(SPLASH_PRELOAD_MARK);
    const firstPreload = head.indexOf('rel="preload"');
    expect(firstPreload).toBeLessThan(head.indexOf("<script"));
    expect(head).toMatch(new RegExp(`<link rel="preload" href="%BASE_URL%${SPLASH_GLB}" as="fetch"[^>]*crossorigin[^>]*fetchpriority="high">`));
    const set = FACE_SETS.get("barfi-splash")!;
    for (const f of SPLASH_FACES) {
      expect(head, f).toMatch(new RegExp(`<link rel="preload" href="%BASE_URL%3d/faces/${set.files![f]}" as="image" crossorigin="anonymous" fetchpriority="high">`));
    }
  });
});
