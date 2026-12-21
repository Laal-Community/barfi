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
  it("preloads the model and every face the splash uses as soon as the splash is painted, with high priority", () => {
    expect(head).toContain(SPLASH_PRELOAD_MARK);
    // in a <template> the parser does not fetch: added to the head once the splash is painted (not before, so they do
    // not take bandwidth from the page's own CSS, fonts and script before its first frame)
    const tpl = head.slice(head.indexOf('<template id="sp-preload">'), head.indexOf("</template>"));
    expect(tpl).toContain(SPLASH_PRELOAD_MARK);
    expect(tpl).toContain(SPLASH_GLB);
    expect(head.replace(tpl, "")).not.toMatch(/rel="(module)?preload"[^>]*(3d\/|splashScene|three)/);
    const after = HTML.slice(HTML.indexOf("__barfiSplashShown = performance.now()"));
    expect(after.slice(0, 300)).toMatch(/getElementById\("sp-preload"\)[\s\S]*document\.head\.appendChild\(t\.content\)/);
    expect(head).toMatch(new RegExp(`<link rel="preload" href="%BASE_URL%${SPLASH_GLB}" as="fetch"[^>]*crossorigin[^>]*fetchpriority="high">`));
    const set = FACE_SETS.get("barfi-splash")!;
    for (const f of SPLASH_FACES) {
      expect(head, f).toMatch(new RegExp(`<link rel="preload" href="%BASE_URL%3d/faces/${set.files![f]}" as="image" crossorigin="anonymous" fetchpriority="high">`));
    }
  });
});
