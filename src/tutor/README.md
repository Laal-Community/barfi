# src/tutor: Barfi voice tutor (app side)

Contract: `types.ts` (interfaces) + `../../api/_lib/tutor/contract.ts` (shared shapes). Full architecture, ownership
and rules: `docs/tutor-architecture.md`.

| Path | What | Owner |
|---|---|---|
| `types.ts`, `machine.ts`, `timer.ts`, `ui/`, `platform/index.ts` | contract, session state machine, 5-min clock, screens, platform picker | lead (Agents 1+5) |
| `conversation.ts`, `progress.ts` | HTTP client for `/api/tutor`, Supabase results | Agent 7 backend |
| `speech/` | Web Speech STT/TTS, cloud voice + audio playback | Agent 3 speech |
| `platform/android*` | BarfiVoice native plugin wrapper | Agent 6 android |
| `lipsync*`, `stage/` | visemes, lip sync, 3D Barfi stage | Agent 4 3d |

Rules: implement the interfaces, don't change them without the lead; every speech engine drives the `LipSyncService`
it is given (`begin` at audio start, `word` on each boundary or `setWords`, `end`); the microphone is on only inside
`listen()`; no audio is stored.
