// Typed input when speech recognition is missing (Firefox, most Android WebViews, insecure pages, denied
// microphone): a SpeechRecognitionService whose "listening" waits for the learner to submit the text box, so the
// tutor screen and the state machine run exactly the same flow for spoken and typed turns.
import type { Listening, MicPermission, RecognitionResult, SpeechRecognitionService } from "../types";

export interface TypedInput extends SpeechRecognitionService {
  /** Hand the typed line to the waiting turn. False when no turn is waiting or the text is empty. */
  submit(text: string): boolean;
  readonly waiting: boolean;
}

export const MAX_TYPED_CHARS = 500;

export function createTypedInput(): TypedInput {
  let pending: { resolve(r: RecognitionResult | null): void } | null = null;
  return {
    kind: "none",
    get waiting() { return !!pending; },
    available: async () => true,
    permission: async (): Promise<MicPermission> => "granted", // no microphone involved
    requestPermission: async () => true,
    listen(): Listening {
      pending?.resolve(null);
      let me: { resolve(r: RecognitionResult | null): void } | null = null;
      const result = new Promise<RecognitionResult | null>((resolve) => { me = { resolve }; pending = me; });
      const end = () => { if (pending === me) { pending = null; me?.resolve(null); } };
      return { result, stop: end, abort: end };
    },
    submit(text: string) {
      const t = text.replace(/\s+/g, " ").trim().slice(0, MAX_TYPED_CHARS);
      if (!t || !pending) return false;
      const p = pending; pending = null;
      p.resolve({ text: t, confidence: null, alternatives: [] });
      return true;
    },
  };
}
