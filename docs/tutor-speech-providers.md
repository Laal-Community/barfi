# Voice tutor: speech providers (speech-to-text and text-to-speech)

Owner: Agent 3 (speech). Code: `src/tutor/speech/`. Every price and quota below was read from the provider's own
page on **2026-12-25** (links next to each figure). Prices change. Check them again before you turn on a paid
provider. Nothing here is called free unless its own page says so, with the conditions it gives.

## 1. Recommendation

| Use | Pick | Cost | Why |
|---|---|---|---|
| **Default (both platforms)** | **On-device**: Web Speech API on the website, Android `SpeechRecognizer` + `TextToSpeech` in the APK (BarfiVoice plugin, Agent 6) | $0 to Barfi | Works with no key and no server cost. Voice quality depends on the device. Word-boundary events still drive the lip sync. |
| **Best cloud voice upgrade (lip sync)** | **Microsoft Azure Speech, Neural voice, Standard (S0)**, e.g. `en-US-AvaMultilingualNeural` | **$15 per 1M characters**, about **$0.011 per minute of Barfi speech** (about $0.027 per 5-minute session) | It is the only provider here that returns **real viseme IDs** (22 mouth shapes) and word boundaries with audio offsets, both through the Speech SDK. That gives true phoneme-based lip sync, not an estimate. Free F0 (0.5M chars/month) is fine for development only, because F0 allows **20 TTS transactions per 60 s across the whole resource**. That is about 5 learners talking at once. |
| Cheapest cloud start (word timing) | **Google Cloud TTS, Neural2** (e.g. `en-US-Neural2-F`): already wired in `api/_lib/tts.ts` | First **1M chars/month free**, then $16 per 1M (about $0.0115/min). Billing must be enabled. | You get exact **word** start times from SSML `<mark>` timepoints. `<mark>` is not billed. No visemes: the app derives the mouth shapes from the letters of each word. |
| Not recommended now | ElevenLabs | Free plan: **no commercial use** | Most natural-sounding voices, with character timestamps. But the free plan forbids commercial use, and paid use costs about 3× Azure per minute. |
| Not recommended now | Amazon Polly Neural | $16 per 1M, plus a second billed request for speech marks | It has visemes, but the speech marks come from a **separate request billed at the same rate**, so you pay for the text twice. The 1M/month neural free tier lasts only for the first 12 months. |

**Plan:** ship on-device by default. Turn on the cloud voice with `TUTOR_TTS_PROVIDER` once a key exists. The client
(`select.ts`) always keeps the device voice behind the cloud voice: a failed cloud line is spoken by the device, and
after two failures in a row the session stays on the device voice.

To use Azure visemes, the server has to use the **Speech SDK** (`microsoft-cognitiveservices-speech-sdk`, a WebSocket
under the hood) and not the REST endpoint. Microsoft says the REST API has "limited" use cases and that events need
the SDK. The current `api/_lib/tts.ts` Azure path uses REST, so it gets audio only. See §5 for the proposal to Agent 7.

## 2. Text-to-speech providers

Characters per minute: AWS's own pricing example gives 1M characters as about 23 h 8 min of speech, which is about
**720 characters per minute** (https://aws.amazon.com/polly/pricing/). ElevenLabs assumes about 1,000 chars/min. The
table uses 720. Barfi speaks slowly for learners (rate 0.85–0.95), so the real per-minute cost is a little lower.

| Provider / voice type | Free allowance (as stated by the provider) | Paid price | ≈ $/min of speech (720 chars) | Timing for lip sync | Commercial use | Source (fetched 2026-12-25) |
|---|---|---|---|---|---|---|
| **Google Cloud TTS: Neural2** | 0–1M chars/month free; **billing must be enabled** | $16 / 1M chars | $0.0115 | Word times via SSML `<mark>` + `enableTimePointing` (v1beta1); `<mark>` not counted | Yes (Google Cloud terms) | https://cloud.google.com/text-to-speech/pricing, https://cloud.google.com/text-to-speech/docs/ssml |
| Google: WaveNet / Standard | 0–4M chars/month free | $4 / 1M | $0.0029 | Same `<mark>` timepoints | Yes | same |
| Google: Chirp 3 HD (most natural) | 0–1M chars/month free | $30 / 1M | $0.0216 | **None**: Chirp 3 HD's SSML list has no `<mark>`, and unknown elements are ignored | Yes | same + https://cloud.google.com/text-to-speech/docs/chirp3-hd |
| Google: Gemini TTS | none | token-priced ($0.50–1 per 1M text tokens + $6–20 per 1M audio tokens, preview prices change Jan 1, 2027) | n/a | None | Yes | pricing page above |
| **Azure Speech: Neural (S0)** | **Free F0**: 0.5M neural chars/month; F0 limit **20 transactions / 60 s** (not adjustable) | **$15 / 1M chars** (East US, Azure Retail Prices API meter "S1 Neural Text To Speech Characters") | **$0.0108** | **Viseme IDs (22) + WordBoundary** with audio offsets (Speech SDK events); blend-shape frames at 60 fps optional | Yes (Azure terms) | https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/ (F0 table; PAYG figures render client-side, so the $15 came from https://prices.azure.com/api/retail/prices), https://learn.microsoft.com/azure/ai-services/speech-service/how-to-speech-synthesis-viseme, https://learn.microsoft.com/azure/ai-services/speech-service/speech-services-quotas-and-limits |
| **ElevenLabs API** | Free plan: 10,000 chars (v4/v3/Multilingual v2) or 20,000 (Turbo-class) per month; **non-commercial only, attribution required**; Voice Library voices not available via API on Free | v4 / v3 / Multilingual v2: $0.08 / 1K chars; v4 Turbo / Flash / v3 Conversational: $0.04 / 1K; paid plans from $6/month (Starter) carry the commercial licence | $0.029 (Turbo) – $0.058 (v4) | Character-level `alignment` from `/with-timestamps` (no visemes) | **Free: no** ("cannot be used for any commercial purpose"); paid: yes | https://elevenlabs.io/pricing/api, https://elevenlabs.io/pricing, https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform, https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps |
| **Amazon Polly: Neural** | 1M chars/month **for the first 12 months**; new AWS accounts also get up to $200 in credits | $16 / 1M chars for speech **or** speech-marks requests (billed separately) | $0.0115 audio only; **$0.023 with visemes** (2 requests) | Speech marks: `viseme`, `word`, `sentence`, `ssml` (not on Generative) | Yes | https://aws.amazon.com/polly/pricing/, https://docs.aws.amazon.com/polly/latest/dg/speechmarks.html, https://docs.aws.amazon.com/polly/latest/dg/ph-table-english-us.html |
| Polly: Standard | 5M chars/month (the pricing page gives no 12-month limit for Standard) | $4 / 1M | $0.0029 (audio) | Speech marks | Yes | same |
| Polly: Generative | 100K chars/month for 12 months | $30 / 1M | $0.0216 | **No speech marks** | Yes | same |
| **Browser `speechSynthesis`** | n/a (device) | $0 | $0 | `boundary` word events (most engines; some network voices send none) | n/a | https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis |
| **Android `TextToSpeech`** | n/a (device) | $0 | $0 | `UtteranceProgressListener.onRangeStart` (API 26+) | n/a | https://developer.android.com/reference/android/speech/tts/UtteranceProgressListener |

### Monthly volume

A 5-minute session is about 2.5 minutes of Barfi speaking, so about **1,800 characters**.

| Provider | Free sessions/month (chars only) | Cost per 1,000 sessions past the free tier |
|---|---|---|
| Google Neural2 | ≈ 555 (1M) | ≈ $29 |
| Google WaveNet/Standard | ≈ 2,200 (4M) | ≈ $7 |
| Azure Neural F0 / S0 | ≈ 277 (0.5M, F0, dev only: 20 req/min) | ≈ $27 (S0) |
| Polly Neural + visemes | ≈ 277 in year one (1M ÷ 2 requests) | ≈ $58 |
| ElevenLabs Turbo (paid) | not commercial on Free | ≈ $72 |

## 3. Speech-to-text options

| Option | Cost | Notes | Source |
|---|---|---|---|
| **Browser Web Speech recognition** (Chrome, Edge, Safari; **not Firefox**) | $0 to Barfi | MDN marks it "Limited availability" (not Baseline). "On some browsers, speech recognition uses a server-based recognition engine by default. Your audio is sent to a web service". Chrome sends the audio to Google. Disclose this in the UI. `processLocally` exists for on-device recognition where supported. | https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition |
| **Android `SpeechRecognizer`** (APK) | $0 | `RecognizerIntent.EXTRA_PREFER_OFFLINE` for on-device recognition (`createOnDeviceSpeechRecognizer` is deprecated in favour of it). Agent 6's plugin. | https://developer.android.com/reference/android/speech/SpeechRecognizer |
| Azure real-time STT | F0: 5 audio hours/month free; S0: **$1.00 / hour** (East US retail meter "S1 Speech To Text") ≈ $0.017/min | Also **pronunciation assessment**, billed as STT (prosody add-on $0.30/h). It could later give real pronunciation scores instead of LLM guesses. | Azure pricing page + Retail Prices API (above) |
| ElevenLabs Scribe v3 Live / v2 Realtime | $0.22 / hour; Free includes 2.5 h realtime (non-commercial) | | https://elevenlabs.io/pricing/api |
| Google Cloud Speech-to-Text | **not researched / unverified** | | n/a |

Cloud STT would mean streaming learner audio through Barfi's server, which goes against the current privacy rule
("no audio is sent to Barfi's server"). Keep STT on-device unless the owner approves that, with disclosure.

## 4. Browser and Android quirks handled in code

| Quirk | Handling (file) | Source |
|---|---|---|
| Firefox and most Android WebViews have no recognition | capability detection → typed input (`env.ts`, `typed.ts`, `select.ts`) | MDN (above) |
| Learners pause mid-sentence; the engine's own end-pointing is too eager | continuous mode + our silence window (1.5 s), no-speech 8 s, max 30 s (`recognition.ts`) | n/a |
| Engines end sessions by themselves (network hiccup, Safari time limit) | quiet auto-restart (max 3), keeps heard text and the unfinished partial (`recognition.ts`) | n/a |
| Android Chrome repeats results in continuous mode and beeps on each start | single-shot mode on Android, engine end-pointing (`recognition.ts`) | known Chrome behaviour, **not verified on a device here** |
| **Chrome stops network voices after ~15 s with no `end` event** | sentence-sized utterances (≤160 chars) + `pause()/resume()` keep-alive **only on desktop Chromium with a network voice** (on Android `pause()` acts as cancel) + per-utterance watchdog + utterances kept referenced (`synthesis.ts`) | https://issues.chromium.org/issues/41294170, https://issues.chromium.org/issues/41346274 |
| Chrome's voice list arrives late | wait for `voiceschanged` (1.5 s max), cache (`voices.ts`) | MDN |
| iOS Safari speaks / plays audio only after a tap | `unlockWebSpeech()` and `HtmlAudioPlayback.unlock()` from the session-start tap; one reused `<audio>` element | n/a |
| Network voices stall on Android | local voices preferred on Android (`voices.ts`) | n/a |

## 5. Cloud TTS endpoint contract (proposal for Agent 7 / lead)

The endpoint stays inside `api/tutor.ts` as action `tts` (one function, same auth, CORS, session token and rate
limits). The client is `src/tutor/speech/cloud.ts`, which parses the answer defensively.

```
POST /api/tutor
{ "action": "tts", "token": "<session token>", "text": "<≤ 600 chars>", "rate": 0.6..1.3, "voice"?: "<provider voice id>" }

200 { "mime": "audio/mpeg",
      "audio": "<base64>",
      "words":   [{ "text": "Hello", "start": 0.08, "dur"?: 0.31 }] | null,   // seconds from the first audio sample
      "visemes": [{ "t": 0.08, "v": "aa" }] | null,                         // NEW; tutor 15-viseme set (types.ts Viseme)
      "provider": "google" | "azure" | "polly" | "elevenlabs",
      "voice": "en-US-AvaMultilingualNeural",
      "chars": 123 }                                                           // billed characters, for usage logs
400 bad-request · 410 session-over · 413 too-long · 429 rate-limited | busy · 502 provider-failed · 503 not-configured
```

* **Contract change for the lead:** add `visemes?: VisemeKey[] | null` to the return type of
  `TutorConversationService.tts()` in `src/tutor/types.ts`. Until then `cloud.ts` reads it if it is present. With
  `visemes` the client calls `lipsync.setTimeline()`; with only `words` it calls `setWords()`; otherwise LipSync
  estimates from the audio clock.
* **Azure (recommended):** Speech SDK `SpeechSynthesizer` with `AudioConfig` set to null (in-memory),
  `SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3`, subscribe to `visemeReceived` (`audioOffset` in 100-ns
  ticks, `visemeId` 0–21) and `wordBoundary`. Convert with `azureTimeline()` from `src/tutor/speech/visemeMaps.ts`
  (pure, importable by the server). Rate goes in SSML `<prosody rate="-10%">`.
* **Google:** as in `api/_lib/tts.ts` today (v1beta1, `<mark name="wN"/>` before each word, `enableTimePointing:
  ["SSML_MARK"]`). Use Neural2/WaveNet/Standard, because Chirp 3 HD ignores `<mark>`.
* **Polly:** two calls (`OutputFormat: mp3` and `json` with `SpeechMarkTypes: ["viseme","word"]`), then `pollyMarks()`.
  Both calls are billed.
* **ElevenLabs:** `/v1/text-to-speech/{voice}/with-timestamps`, then `elevenWords(alignment)`. Paid plan only.
* **Limits:** cap text at 600 chars (`MAX_TTS_CHARS`). Allow only live session tokens. Use per-learner rate limits
  (a session makes about 10–20 lines). Never log the text with the learner id. Cache by `sha256(voice|rate|text)`
  for repeated fixed lines (the opening line). Polly's pricing page explicitly allows caching and replaying, at no
  extra cost.
* **Env (server only):** `TUTOR_TTS_PROVIDER=azure|google`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`,
  `AZURE_TTS_VOICE` (default `en-US-AvaMultilingualNeural`), `GOOGLE_TTS_API_KEY`, `GOOGLE_TTS_VOICE` (default
  `en-US-Neural2-F`). No `VITE_` variables. The browser and APK never see keys.

## 6. Android (Agent 6) alignment

Same interfaces (`SpeechRecognitionService`, `SpeechSynthesisService` from `src/tutor/types.ts`). `select.ts` loads
`src/tutor/platform/android.ts` (`nativeRecognition`, `nativeSynthesis`) dynamically when `isNative()`, and never uses
Web Speech in the WebView. The cloud voice plays through `HtmlAudioPlayback` (an `<audio>` element) in the WebView.
Please make the plugin take **audio focus** (`AUDIOFOCUS_GAIN_TRANSIENT`) for that playback too, or expose
`requestAudioFocus/abandonAudioFocus` so `select.ts` can call it around cloud lines. The `interrupted` event should
also stop `HtmlAudioPlayback` (`stack.voice.stop()`).

## 7. Not verified here

* No microphone, speaker or real browser in the sandbox. Everything in `src/tutor/speech` is covered by unit tests
  with mocked Web Speech / `<audio>` (80 tests). It has **not** been tried on Chrome desktop, Android Chrome, iOS
  Safari or in the APK.
* The Android Chrome continuous-mode duplication and the start beep are treated as known behaviour, not reproduced.
* No provider account or key was used. Voice quality was not listened to, and latency was not measured.
* Azure pay-as-you-go prices on the HTML pricing page render client-side. The $15 / 1M and $1 / h figures come from
  Microsoft's Retail Prices API (East US, USD). Other regions or currencies may differ.
* Google Cloud Speech-to-Text pricing was not researched.
