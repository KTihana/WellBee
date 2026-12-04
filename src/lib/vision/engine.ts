import { create } from 'zustand';

/**
 * On-device food photo recognition (Food-101 classifier, int8, in a Web Worker). The photo never leaves the device: the model is
 * served from our own origin (/models, `npm run models:fetch`), cached by the browser after the first download, and the picture is
 * decoded to pixels in memory, classified and dropped (never stored, never uploaded). docs/photo-food.md.
 */
export type PhotoStatus = 'idle' | 'loading' | 'ready' | 'error';
interface PhotoState { status: PhotoStatus; progress: number; error?: 'missing' | 'failed' }
export const usePhotoModel = create<PhotoState>(() => ({ status: 'idle', progress: 0 }));

export interface RawGuess { label: string; p: number }
/** The classifier needs a worker and WebAssembly; the picture itself comes from a plain file input (works on plain http too). */
export const photoSupported = (): boolean => typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && typeof createImageBitmap !== 'undefined';

/** The model sees 224 px after resizing the short side to 256: decoding larger than that only costs time and memory. */
export const SHORT_SIDE = 256;

let worker: Worker | null = null;
let loading: Promise<void> | null = null;
let seq = 0;
const pending = new Map<number, { ok: (g: RawGuess[]) => void; fail: (e: Error) => void }>();

function spawn(): Worker {
  const w = new Worker(new URL('./food.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (ev: MessageEvent) => {
    const m = ev.data as { type: string; pct?: number; id?: number; guesses?: RawGuess[]; why?: string };
    if (m.type === 'progress') usePhotoModel.setState((s) => ({ progress: Math.max(s.progress, m.pct ?? 0) }));
    else if (m.type === 'result' && m.id != null) { pending.get(m.id)?.ok(m.guesses ?? []); pending.delete(m.id); }
    else if (m.type === 'fail' && m.id != null) { pending.get(m.id)?.fail(new Error(m.why || 'classify')); pending.delete(m.id); }
  };
  return w;
}

/** Start loading (downloading the first time). Safe to call again: one load at a time. */
export function preparePhotoModel(): Promise<void> {
  if (usePhotoModel.getState().status === 'ready') return Promise.resolve();
  if (loading) return loading;
  usePhotoModel.setState({ status: 'loading', progress: 0, error: undefined });
  worker ??= spawn();
  const w = worker;
  loading = new Promise<void>((resolve, reject) => {
    const prev = w.onmessage!;
    w.onmessage = (ev: MessageEvent) => {
      const m = ev.data as { type: string; reason?: 'missing' | 'failed' };
      if (m.type === 'ready') { w.onmessage = prev; resolve(); }
      else if (m.type === 'error') { w.onmessage = prev; reject(Object.assign(new Error('load'), { reason: m.reason })); }
      else prev.call(w, ev);
    };
    w.postMessage({ type: 'load', origin: location.origin });
  }).then(() => {
    usePhotoModel.setState({ status: 'ready', progress: 100 });
  }, (e: Error & { reason?: 'missing' | 'failed' }) => {
    worker?.terminate(); worker = null; loading = null;
    usePhotoModel.setState({ status: 'error', error: e.reason ?? 'failed' });
    throw e;
  });
  return loading;
}

/** Decode a picked photo (camera or library, EXIF rotation applied) to small RGBA pixels. */
export async function decodePhoto(file: Blob): Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const k = Math.min(1, SHORT_SIDE / Math.min(bmp.width, bmp.height));
    const width = Math.max(1, Math.round(bmp.width * k)), height = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement('canvas');
    c.width = width; c.height = height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('canvas');
    ctx.drawImage(bmp, 0, 0, width, height);
    return { data: ctx.getImageData(0, 0, width, height).data, width, height };
  } finally { bmp.close(); }
}

/** Classify one photo. Pixels are transferred to the worker and gone afterwards; resolves the best ten guesses (probabilities). */
export async function classifyPhoto(file: Blob): Promise<RawGuess[]> {
  await preparePhotoModel();
  const img = await decodePhoto(file);
  if (!worker) throw new Error('not loaded');
  const id = ++seq;
  const w = worker;
  return new Promise((ok, fail) => { pending.set(id, { ok, fail }); w.postMessage({ type: 'run', id, ...img }, [img.data.buffer]); });
}
