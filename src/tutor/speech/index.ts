// src/tutor/speech: the shared cross-platform audio layer (Agent 3). Entry point for the tutor screen.
export * from "./web";
export { selectSpeech, withFallback } from "./select";
export type { SpeechStack, SelectOptions, TutorVoice, NativeSpeech } from "./select";
export { cloudSynthesis, parseCloudTts, MAX_TTS_CHARS } from "./cloud";
export type { CloudSynthesis, CloudTtsRequest, CloudTtsResponse, CloudProvider } from "./cloud";
export { HtmlAudioPlayback, SILENT_WAV } from "./audio";
export { audioControls, createAudioControls } from "./controls";
export type { AudioControls } from "./controls";
export { createTypedInput, MAX_TYPED_CHARS } from "./typed";
export type { TypedInput } from "./typed";
export { requestMicrophone, currentMicState, queryMicPermission, watchMicPermission, micStateFromError } from "./permission";
export type { MicState, MicRequestResult } from "./permission";
export { detectCapabilities } from "./env";
export type { WebSpeechCapabilities } from "./env";
export { azureViseme, azureTimeline, pollyMarks, elevenWords, AZURE_VISEME, POLLY_VISEME } from "./visemeMaps";
