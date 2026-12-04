/// <reference lib="webworker" />
import { env, pipeline, RawImage } from '@huggingface/transformers';

/**
 * Food-101 classifier in a worker (ConvNeXt-Tiny, int8, about 34 MB, WebAssembly). Files come from our own server only (/models/...);
 * no remote host is allowed. The photo pixels arrive as a transferred buffer, are classified and dropped. docs/photo-food.md has the why.
 */
const MODEL = 'juan1211/pratos-convnext-tiny-food101';
type Classify = (img: RawImage, o: { top_k: number }) => Promise<{ label: string; score: number }[]>;
let classify: Classify | null = null;

const files = new Map<string, { loaded: number; total: number }>();
function report(e: { status?: string; file?: string; loaded?: number; total?: number }) {
  if (e.status !== 'progress' || !e.file) return;
  files.set(e.file, { loaded: e.loaded ?? 0, total: e.total ?? 0 });
  let l = 0, t = 0;
  for (const f of files.values()) { l += f.loaded; t += f.total; }
  if (t) postMessage({ type: 'progress', pct: Math.min(99, Math.round((l / t) * 100)) });
}

self.onmessage = async (ev: MessageEvent) => {
  const m = ev.data as { type: 'load'; origin: string } | { type: 'run'; id: number; width: number; height: number; data: Uint8ClampedArray };
  if (m.type === 'load') {
    try {
      env.allowRemoteModels = false; env.allowLocalModels = true;
      env.localModelPath = '/models/'; // relative on purpose: transformers.js only reads same-origin files for a path (not a full URL)
      const wasm = env.backends.onnx.wasm;
      if (wasm) wasm.wasmPaths = { mjs: `${m.origin}/models/ort/ort-wasm-simd-threaded.asyncify.mjs`, wasm: `${m.origin}/models/ort/ort-wasm-simd-threaded.asyncify.wasm` };
      const probe = await fetch(`${m.origin}/models/${MODEL}/config.json`, { method: 'HEAD' });
      if (!probe.ok) { postMessage({ type: 'error', reason: 'missing' }); return; }
      classify = (await pipeline('image-classification', MODEL, { device: 'wasm', dtype: 'q8', progress_callback: report })) as unknown as Classify;
      postMessage({ type: 'ready' });
    } catch { postMessage({ type: 'error', reason: 'failed' }); }
    return;
  }
  try {
    if (!classify) throw new Error('not loaded');
    const out = await classify(new RawImage(m.data, m.width, m.height, 4), { top_k: 10 });
    postMessage({ type: 'result', id: m.id, guesses: out.map((o) => ({ label: o.label, p: o.score })) });
  } catch (e) { postMessage({ type: 'fail', id: m.id, why: String((e as Error)?.message ?? e).slice(0, 300) }); }
};
