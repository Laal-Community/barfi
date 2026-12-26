import { afterEach, describe, expect, it, vi } from "vitest";
import { currentMicState, micStateFromError, queryMicPermission, requestMicrophone, watchMicPermission } from "./permission";

afterEach(() => vi.unstubAllGlobals());
const err = (name: string) => Object.assign(new Error(name), { name });

describe("microphone permission", () => {
  it("requests the mic and closes the stream at once", async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop }] }));
    vi.stubGlobal("navigator", { userAgent: "", mediaDevices: { getUserMedia } });
    vi.stubGlobal("isSecureContext", true);
    await expect(requestMicrophone()).resolves.toEqual({ ok: true, state: "granted" });
    expect(stop).toHaveBeenCalled();
  });
  it.each([["NotAllowedError", "denied"], ["NotFoundError", "no-device"], ["NotReadableError", "busy"], ["Weird", "unknown"]])("maps %s to %s", async (name, state) => {
    vi.stubGlobal("navigator", { userAgent: "", mediaDevices: { getUserMedia: async () => { throw err(name); } } });
    vi.stubGlobal("isSecureContext", true);
    await expect(requestMicrophone()).resolves.toEqual({ ok: false, state });
    expect(micStateFromError(err(name))).toBe(state);
  });
  it("refuses on insecure pages and without getUserMedia", async () => {
    vi.stubGlobal("navigator", { userAgent: "" });
    vi.stubGlobal("isSecureContext", false);
    await expect(requestMicrophone()).resolves.toEqual({ ok: false, state: "insecure" });
    vi.stubGlobal("isSecureContext", true);
    await expect(requestMicrophone()).resolves.toEqual({ ok: false, state: "unsupported" });
    expect(await currentMicState()).toBe("unsupported");
  });
  it("reads and watches the permissions API, unknown where it throws", async () => {
    const status = { state: "prompt", onchange: null as null | (() => void) };
    vi.stubGlobal("navigator", { userAgent: "", permissions: { query: async () => status }, mediaDevices: { getUserMedia: vi.fn() } });
    vi.stubGlobal("isSecureContext", true);
    expect(await queryMicPermission()).toBe("prompt");
    const seen: string[] = [];
    const off = await watchMicPermission((p) => seen.push(p));
    status.state = "granted"; status.onchange?.();
    off();
    expect(seen).toEqual(["granted"]);
    expect(await currentMicState()).toBe("granted");
    vi.stubGlobal("navigator", { userAgent: "", permissions: { query: async () => { throw new TypeError("microphone"); } } });
    expect(await queryMicPermission()).toBe("unknown");
  });
});
