// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { mountGoogleButton, withTimeout } from "./googleIdentity";

type W = Window & { google?: unknown };
afterEach(() => { delete (window as W).google; document.body.replaceChildren(); });

function fakeGis(render: (el: HTMLElement) => void) {
  const init = vi.fn();
  (window as W).google = { accounts: { id: { initialize: init, renderButton: vi.fn(render) } } };
  return init;
}

describe("Google's popup button", () => {
  it("renders Google's button in popup mode with a hashed nonce and hands back the raw nonce", async () => {
    const init = fakeGis((el) => el.appendChild(document.createElement("iframe")));
    const el = document.body.appendChild(document.createElement("div"));
    const onCredential = vi.fn();
    expect(await mountGoogleButton(el, { width: 320, onCredential }, 500)).toBe(true);
    const o = init.mock.calls[0][0];
    expect(o.ux_mode).toBe("popup");
    expect(o.nonce).toMatch(/^[0-9a-f]{64}$/);
    o.callback({ credential: "tok" });
    const { credential, nonce } = onCredential.mock.calls[0][0];
    expect(credential).toBe("tok");
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce)));
    expect(Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("")).toBe(o.nonce);
  });

  it("gives up (pill keeps the redirect) when Google's button never appears", async () => {
    fakeGis(() => {});
    const el = document.body.appendChild(document.createElement("div"));
    const t = Date.now();
    expect(await mountGoogleButton(el, { width: 320, onCredential: () => {} }, 200)).toBe(false);
    expect(Date.now() - t).toBeLessThan(1500);
    expect(el.childElementCount).toBe(0);
  });

  it("gives up when Google's script does not load in time", async () => {
    const el = document.body.appendChild(document.createElement("div"));
    expect(await mountGoogleButton(el, { width: 320, onCredential: () => {} }, 200)).toBe(false);
  });

  it("withTimeout falls back on slowness and on errors", async () => {
    expect(await withTimeout(new Promise(() => {}), 20, "late")).toBe("late");
    expect(await withTimeout(Promise.reject(new Error("x")), 1000, "err")).toBe("err");
    expect(await withTimeout(Promise.resolve("ok"), 1000, "no")).toBe("ok");
  });
});
