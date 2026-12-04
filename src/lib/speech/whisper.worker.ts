/// <reference lib="webworker" />
import { env, pipeline } from '@huggingface/transformers';

/**
 * Whisper in a worker. Files come from our own server only (/models/...): no remote host is allowed. Model: whisper-small, int8
 * ("quantized") encoder + merged decoder, about 250 MB, WebAssembly. docs/speech.md has the why.
 */
const MODEL = 'onnx-community/whisper-small';
const LANG = { en: 'english', hr: 'croatian' } as const;
type Asr = (a: Float32Array, o: Record<string, unknown>) => Promise<{ text: string } | { text: string }[]>;
let asr: Asr | null = null;

const files = new Map<string, { loaded: number; total: number }>();
function report(e: { status?: string; file?: string; loaded?: number; total?: number }) {
  if (e.status !== 'progress' || !e.file) return;
  files.set(e.file, { loaded: e.loaded ?? 0, total: e.total ?? 0 });
  let l = 0, t = 0;
  for (const f of files.values()) { l += f.loaded; t += f.total; }
  if (t) postMessage({ type: 'progress', pct: Math.min(99, Math.round((l / t) * 100)) });
}

self.onmessage = async (ev: MessageEvent) => {
  const m = ev.data as { type: 'load'; origin: string } | { type: 'run'; id: number; audio: Float32Array; lang: keyof typeof LANG };
  if (m.type === 'load') {
    try {
      env.allowRemoteModels = false; env.allowLocalModels = true;
      env.localModelPath = '/models/'; // relative on purpose: transformers.js only reads same-origin files for a path (not a full URL)
      const wasm = env.backends.onnx.wasm;
      if (wasm) wasm.wasmPaths = { mjs: `${m.origin}/models/ort/ort-wasm-simd-threaded.asyncify.mjs`, wasm: `${m.origin}/models/ort/ort-wasm-simd-threaded.asyncify.wasm` };
      const probe = await fetch(`${m.origin}/models/${MODEL}/config.json`, { method: 'HEAD' });
      if (!probe.ok) { postMessage({ type: 'error', reason: 'missing' }); return; }
      asr = (await pipeline('automatic-speech-recognition', MODEL, {
        device: 'wasm', dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, progress_callback: report,
      })) as unknown as Asr;
      postMessage({ type: 'ready' });
    } catch { postMessage({ type: 'error', reason: 'failed' }); }
    return;
  }
  try {
    if (!asr) throw new Error('not loaded');
    const out = await asr(m.audio, { language: LANG[m.lang], task: 'transcribe', chunk_length_s: 30 });
    postMessage({ type: 'result', id: m.id, text: (Array.isArray(out) ? out.map((o) => o.text).join(' ') : out.text).trim() });
  } catch (e) { postMessage({ type: 'fail', id: m.id, why: String((e as Error)?.message ?? e).slice(0, 300) }); }
};
