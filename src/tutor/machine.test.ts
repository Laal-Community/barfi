// Session state machine rules.
import { describe, expect, it } from "vitest";
import { initialMachine, micAllowed, reduce, type MachineEvent, type MachineState } from "./machine";

const run = (events: MachineEvent[], s: MachineState = initialMachine) => events.reduce(reduce, s);

describe("tutor state machine", () => {
  it("runs a normal conversation", () => {
    let s = run([{ type: "START" }, { type: "STARTED" }]);
    expect(s.phase).toBe("speaking");
    s = run([{ type: "SPEAK_END" }, { type: "LISTEN" }], s);
    expect(s.phase).toBe("listening");
    expect(micAllowed(s.phase)).toBe(true);
    s = run([{ type: "HEARD" }], s);
    expect(s.phase).toBe("thinking");
    expect(micAllowed(s.phase)).toBe(false);
    s = run([{ type: "REPLY" }, { type: "SPEAK_END" }], s);
    expect(s.phase).toBe("ready");
  });
  it("ignores a second start while a session runs (no duplicates)", () => {
    const s = run([{ type: "START" }, { type: "START" }]);
    expect(s.phase).toBe("starting");
    expect(run([{ type: "START" }], run([{ type: "START" }, { type: "STARTED" }])).phase).toBe("speaking");
  });
  it("never listens while Barfi speaks", () => {
    expect(run([{ type: "START" }, { type: "STARTED" }, { type: "LISTEN" }]).phase).toBe("speaking");
  });
  it("time up ends any active phase and late events are ignored", () => {
    for (const pre of [[], [{ type: "SPEAK_END" }], [{ type: "SPEAK_END" }, { type: "LISTEN" }], [{ type: "SPEAK_END" }, { type: "HEARD" }]] as MachineEvent[][]) {
      const s = run([{ type: "START" }, { type: "STARTED" }, ...pre, { type: "TIME_UP" }]);
      expect(s.phase).toBe("ending");
      expect(s.endReason).toBe("time");
      expect(run([{ type: "REPLY" }, { type: "LISTEN" }, { type: "HEARD" }, { type: "SPEAK_START" }], s).phase).toBe("ending");
    }
    const done = run([{ type: "START" }, { type: "STARTED" }, { type: "END_EARLY" }, { type: "REVIEW_READY" }]);
    expect(done).toMatchObject({ phase: "review", endReason: "early" });
    expect(run([{ type: "RESET" }], done).phase).toBe("idle");
  });
  it("resumes a saved session, or reviews it as interrupted when its time passed", () => {
    expect(run([{ type: "RESUME", expired: false }]).phase).toBe("ready");
    expect(run([{ type: "RESUME", expired: true }])).toMatchObject({ phase: "ending", endReason: "interrupted" });
  });
  it("start and reply failures recover", () => {
    expect(run([{ type: "START" }, { type: "START_FAILED", problem: "offline" }])).toMatchObject({ phase: "error", problem: "offline" });
    const s = run([{ type: "START" }, { type: "STARTED" }, { type: "SPEAK_END" }, { type: "HEARD" }, { type: "REPLY_FAILED", problem: "busy" }]);
    expect(s).toMatchObject({ phase: "ready", problem: "busy" });
    expect(run([{ type: "LISTEN" }, { type: "HEARD_NOTHING" }], s).phase).toBe("ready");
  });
});
