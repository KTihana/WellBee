/**
 * Camera + barcode decoding. Loaded lazily (only when Scan opens): the native BarcodeDetector where the browser has it
 * (Android Chrome), otherwise zxing-wasm (Safari on iPhone and Mac), both bundled; no CDN. Needs a secure context.
 */
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { normalizeBarcode } from './validate.ts';

export type ScanFailure = 'denied' | 'no-camera' | 'failed';
export class ScanError extends Error { constructor(readonly reason: ScanFailure) { super(reason); } }

export interface ScanHandle { stop: () => void }

const FORMATS_NATIVE = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const FORMATS_ZXING = ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E'] as const;
const INTERVAL_MS = 140;
const MAX_SIDE = 960;

interface NativeDetector { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
interface NativeCtor { new (o: { formats: string[] }): NativeDetector; getSupportedFormats?: () => Promise<string[]> }

async function nativeDetector(): Promise<NativeDetector | null> {
  const Ctor = (globalThis as { BarcodeDetector?: NativeCtor }).BarcodeDetector;
  if (!Ctor) return null;
  try {
    const supported = (await Ctor.getSupportedFormats?.()) ?? FORMATS_NATIVE;
    const formats = FORMATS_NATIVE.filter((f) => supported.includes(f));
    return formats.length ? new Ctor({ formats }) : null;
  } catch { return null; }
}

async function zxingReader(): Promise<(img: ImageData) => Promise<string | null>> {
  const z = await import('zxing-wasm/reader');
  z.prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });
  return async (img) => {
    const r = await z.readBarcodes(img, { formats: [...FORMATS_ZXING], tryHarder: true, maxNumberOfSymbols: 1 });
    return r.find((x) => x.isValid)?.text ?? null;
  };
}

async function openCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new ScanError('failed');
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (e) {
    const name = (e as { name?: string }).name;
    if (name === 'NotAllowedError' || name === 'SecurityError') throw new ScanError('denied');
    if (name === 'NotFoundError' || name === 'OverconstrainedError') throw new ScanError('no-camera');
    throw new ScanError('failed');
  }
}

/** Start the rear camera in `video` and call `onCode` with every decoded raw string (the caller validates). `stop()` releases the camera. */
export async function startScanner(video: HTMLVideoElement, onCode: (raw: string) => void): Promise<ScanHandle> {
  const stream = await openCamera();
  let stopped = false;
  const stop = () => {
    stopped = true;
    for (const t of stream.getTracks()) t.stop();
    video.srcObject = null;
  };
  try {
    video.muted = true; video.setAttribute('playsinline', 'true');
    video.srcObject = stream;
    await video.play().catch(() => undefined);
    const native = await nativeDetector();
    const zx = native ? null : await zxingReader();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const tick = async () => {
      if (stopped) return;
      try {
        if (video.readyState >= 2 && video.videoWidth > 0) {
          if (native) {
            const hit = (await native.detect(video))[0];
            if (hit?.rawValue && !stopped) onCode(hit.rawValue);
          } else if (zx && ctx) {
            const k = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
            canvas.width = Math.round(video.videoWidth * k); canvas.height = Math.round(video.videoHeight * k);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const text = await zx(ctx.getImageData(0, 0, canvas.width, canvas.height));
            if (text && !stopped) onCode(text);
          }
        }
      } catch { /* one bad frame: try the next */ }
      if (!stopped) window.setTimeout(() => void tick(), INTERVAL_MS);
    };
    void tick();
  } catch (e) { stop(); throw e instanceof ScanError ? e : new ScanError('failed'); }
  return { stop };
}

/**
 * Try to optically decode a retail barcode (EAN-13/8, UPC-A/E) from a static image file.
 * Uses native BarcodeDetector when available, otherwise bundled zxing-wasm. Never throws.
 */
export async function decodeBarcodeFromFile(file: File): Promise<string | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = url;
    });
    const native = await nativeDetector();
    if (native) {
      const hits = await native.detect(img).catch(() => []);
      for (const h of hits) {
        const norm = h?.rawValue ? normalizeBarcode(h.rawValue) : null;
        if (norm) return norm.code;
      }
    }
    const zx = await zxingReader().catch(() => null);
    if (!zx) return null;
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const raw = await zx(ctx.getImageData(0, 0, canvas.width, canvas.height)).catch(() => null);
    return raw ? (normalizeBarcode(raw)?.code ?? null) : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
