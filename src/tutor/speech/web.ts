// Website speech implementations (kept as the entry the architecture doc names). See recognition.ts / synthesis.ts.
export { webRecognition, createWebRecognition, listenWeb, mapRecognitionError, LISTEN_DEFAULTS } from "./recognition";
export type { WebListenOptions, ListenState } from "./recognition";
export { webSynthesis, createWebSynthesis, splitForSpeech, unlockWebSpeech, clampRate, RATE_MIN, RATE_MAX } from "./synthesis";
export { pickEnglishVoice, rankEnglishVoices, scoreVoice, loadVoices, setPreferredVoiceName, preferredVoiceName } from "./voices";
