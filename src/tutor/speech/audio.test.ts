import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HtmlAudioPlayback, SILENT_WAV } from "./audio";
import { createAudioControls } from "./controls";
import { FakeAudio, flush } from "./testFakes";

beforeEach(() => { FakeAudio.instances = []; FakeAudio.failPlay = false; vi.stubGlobal("Audio", FakeAudio); });
afterEach(() => vi.unstubAllGlobals());

describe("HtmlAudioPlayback", () => {
  it("plays, reports start and the real position, resolves done at the end", async () => {
    const p = new HtmlAudioPlayback(createAudioControls(false));
    const out = p.play("blob:one");
    await p.started();
    const el = FakeAudio.instances[0];
    el.currentTime = 1.25;
    expect(p.position()).toBe(1.25);
    el.end();
    await expect(out).resolves.toBe("done");
  });
  it("reuses one element (iOS unlock) and replays the last line", async () => {
    const p = new HtmlAudioPlayback(createAudioControls(false));
    p.unlock();
    expect(FakeAudio.instances[0].src).toBe(SILENT_WAV);
    const a = p.play("blob:line"); await flush(); FakeAudio.instances[0].end(); await a;
    const b = p.replay(); await flush();
    expect(FakeAudio.instances.length).toBe(1);
    expect(FakeAudio.instances[0].src).toBe("blob:line");
    FakeAudio.instances[0].end();
    await expect(b).resolves.toBe("done");
  });
  it("stop() resolves stopped; a new play stops the old one", async () => {
    const p = new HtmlAudioPlayback(createAudioControls(false));
    const a = p.play("blob:a");
    const b = p.play("blob:b");
    await expect(a).resolves.toBe("stopped");
    p.stop();
    await expect(b).resolves.toBe("stopped");
  });
  it("blocked autoplay resolves error instead of hanging", async () => {
    FakeAudio.failPlay = true;
    const p = new HtmlAudioPlayback(createAudioControls(false));
    await expect(p.play("blob:x")).resolves.toBe("error");
  });
  it("mute follows the shared controls immediately", async () => {
    const c = createAudioControls(false);
    const p = new HtmlAudioPlayback(c);
    void p.play("blob:x"); await flush();
    c.setMuted(true);
    expect(FakeAudio.instances[0].muted).toBe(true);
    c.setMuted(false);
    expect(FakeAudio.instances[0].muted).toBe(false);
  });
  it("replay without a line is an error", async () => {
    await expect(new HtmlAudioPlayback(createAudioControls(false)).replay()).resolves.toBe("error");
  });
});
