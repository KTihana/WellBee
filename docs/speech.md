# On-device speech to text (dream dictation)

Mic button in `DreamFields` (Today check-in, Sleep page, dream diary). One tap listens, a second tap stops. Text arrives in pieces every few seconds, stays editable, and is appended with one space (`src/lib/speech/text.ts`).

## Pipeline
`capture.ts` (mic -> AudioWorklet -> 16 kHz mono, in memory only) -> `chunker.ts` (cut at a 0.6 s pause once there are 4 s, or at 12 s; silent pieces dropped) -> `engine.ts` -> `whisper.worker.ts` (Web Worker, transformers.js 4.3.2, onnxruntime-web WASM) -> text. `dictation.ts` ties them together; `features/sleep/useDictation.ts` is the React hook. Language is EN or HR (small toggle beside the mic, defaults to the app language).

## Model choice
Whisper multilingual, ONNX, int8 ("quantized") encoder + merged decoder, from `onnx-community/whisper-*`.

| Model | int8 size | Croatian (our reading of the Whisper paper's FLEURS word error rates, approximate) |
|---|---|---|
| tiny | ~41 MB | poor, many wrong words |
| base | ~77 MB | weak, usable for English only |
| **small** | **~249 MB** | acceptable for short dream notes (about a quarter of the words off in the paper, better on clear speech) |

Chosen: **whisper-small int8** (92 MB encoder + 157 MB decoder), the smallest that handles Croatian acceptably. English is very good. Change the model by `npm run models:fetch -- --model base` plus the `MODEL` constant in the worker. WebGPU is not used: its fp16 files are about twice as big and int8 is not reliable there, so one WASM download is the single path. Speed measured headless with 4 threads (cross-origin isolated): about 2.5 s for a 5 s clip; single-threaded it was about 7 s.

## Where it is loaded from
Our own origin only. `npm run models:fetch` downloads the files from Hugging Face into `models/` (gitignored, never committed) and copies the matching onnxruntime WASM runtime into `models/ort/`. `server.js` serves `/models` (dev and production). `env.allowRemoteModels = false`: the browser never calls a third-party host. The first mic tap downloads the model (progress line "Getting voice ready... 35%", she can type meanwhile), transformers.js caches the files in Cache Storage, later loads need no network. `server.js` also sends COOP/COEP headers so the WASM can use threads (safe: no third-party assets).

## Privacy
Audio stays in memory, is transcribed on the device and discarded; nothing is uploaded or stored (no raw audio, no files). The microphone permission is asked only when listening starts. Denied or unsupported: one friendly line, typing still works. Plain http on the LAN has no microphone (insecure context): the same friendly line.

## Not covered
Android WebView (APK) microphone permission wiring; WebGPU path; Safari below 16.4 (no AudioWorklet).
