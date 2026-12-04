/**
 * Read the ingredient list from a photo, fully on this device. tesseract.js is loaded only when this runs; its worker, wasm core and
 * English data are served from our own origin (/ocr, copied by scripts/skin/copy-ocr.mjs), so nothing is uploaded and no CDN is called.
 */
export type OcrFailure = 'load' | 'read';
export class OcrError extends Error { constructor(readonly reason: OcrFailure) { super(reason); } }

const BASE = '/ocr';

/** Shrink and grey the photo first: big phone photos make OCR slow and no more accurate. */
export async function prepareImage(file: Blob, maxSide = 1800): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext('2d');
  if (!ctx) throw new OcrError('read');
  ctx.filter = 'grayscale(1) contrast(1.25)';
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/** Recognised text for one photo. `onProgress` gets 0..1. */
export async function readText(image: Blob, onProgress?: (p: number) => void): Promise<string> {
  let worker: import('tesseract.js').Worker;
  try {
    const { createWorker } = await import('tesseract.js');
    worker = await createWorker('eng', 1, {
      workerPath: `${BASE}/worker.min.js`, corePath: BASE, langPath: `${BASE}/lang`, gzip: true, workerBlobURL: false,
      logger: (m: { status?: string; progress?: number }) => { if (m.status === 'recognizing text') onProgress?.(m.progress ?? 0); },
    });
  } catch { throw new OcrError('load'); }
  try {
    const canvas = await prepareImage(image);
    const { data } = await worker.recognize(canvas);
    return data.text;
  } catch (e) { throw e instanceof OcrError ? e : new OcrError('read'); }
  finally { await worker.terminate().catch(() => undefined); }
}
