// The tutor session's state machine (pure). The screen dispatches events; side effects (speaking, listening,
// calling the server) are started by the screen when the phase changes. Guards here make the rules hold whatever
// order events arrive in: one session at a time, nothing happens after time is up, the microphone is never on while
// Barfi speaks, a late reply after the end is ignored.

export type Phase =
  | "idle"        // before a session (level picker, history)
  | "starting"    // asking the server for the opening line
  | "speaking"    // Barfi is talking
  | "ready"       // learner's turn: waiting for a tap on the mic or typed text
  | "listening"   // microphone on
  | "thinking"    // waiting for Barfi's reply
  | "ending"      // time is up (or ended early): writing the review
  | "review"      // the session-complete screen
  | "error";      // could not start (not set up, offline, busy)

export type EndReason = "time" | "early" | "interrupted";

export interface MachineState { phase: Phase; endReason: EndReason | null; problem: string | null; turnId: number }

export type MachineEvent =
  | { type: "START" }
  | { type: "STARTED" }
  | { type: "RESUME"; expired: boolean }
  | { type: "START_FAILED"; problem: string }
  | { type: "SPEAK_START" }
  | { type: "SPEAK_END" }
  | { type: "LISTEN" }
  | { type: "HEARD" }            // the learner finished a line (spoken or typed): ask Barfi
  | { type: "HEARD_NOTHING" }    // stopped, nothing heard, or a recognition error
  | { type: "REPLY" }            // Barfi's reply arrived (it is spoken next)
  | { type: "REPLY_FAILED"; problem: string }
  | { type: "TIME_UP" }
  | { type: "END_EARLY" }
  | { type: "REVIEW_READY" }
  | { type: "RESET" };

export const initialMachine: MachineState = { phase: "idle", endReason: null, problem: null, turnId: 0 };

/** Phases inside a running session (the timer runs, a second session cannot start). */
export const ACTIVE: ReadonlySet<Phase> = new Set(["speaking", "ready", "listening", "thinking"]);
export const inSession = (p: Phase) => ACTIVE.has(p) || p === "starting";

export function reduce(s: MachineState, e: MachineEvent): MachineState {
  const to = (phase: Phase, extra: Partial<MachineState> = {}): MachineState => ({ ...s, phase, ...extra });
  switch (e.type) {
    case "START":
      // one session at a time: a double tap or a second tab's start is ignored while one runs
      return s.phase === "idle" || s.phase === "error" || s.phase === "review" ? to("starting", { endReason: null, problem: null }) : s;
    case "STARTED":
      return s.phase === "starting" ? to("speaking") : s;
    case "RESUME":
      if (s.phase !== "idle" && s.phase !== "starting") return s;
      return e.expired ? to("ending", { endReason: "interrupted" }) : to("ready");
    case "START_FAILED":
      return s.phase === "starting" ? to("error", { problem: e.problem }) : s;
    case "SPEAK_START":
      return ACTIVE.has(s.phase) ? to("speaking") : s;
    case "SPEAK_END":
      return s.phase === "speaking" ? to("ready") : s;
    case "LISTEN":
      return s.phase === "ready" ? to("listening") : s;
    case "HEARD":
      return s.phase === "listening" || s.phase === "ready" ? to("thinking", { turnId: s.turnId + 1, problem: null }) : s;
    case "HEARD_NOTHING":
      return s.phase === "listening" ? to("ready") : s;
    case "REPLY":
      return s.phase === "thinking" ? to("speaking") : s;
    case "REPLY_FAILED":
      return s.phase === "thinking" ? to("ready", { problem: e.problem }) : s;
    case "TIME_UP":
      return ACTIVE.has(s.phase) ? to("ending", { endReason: "time" }) : s;
    case "END_EARLY":
      return ACTIVE.has(s.phase) ? to("ending", { endReason: "early" }) : s;
    case "REVIEW_READY":
      return s.phase === "ending" ? to("review") : s;
    case "RESET":
      return s.phase === "review" || s.phase === "error" || s.phase === "idle" ? { ...initialMachine, turnId: s.turnId } : s;
  }
}

/** The microphone may be on only in this phase. */
export const micAllowed = (p: Phase) => p === "listening";
