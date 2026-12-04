import { useEffect, useState } from 'react';
import { create } from 'zustand';
import i18n from '../../i18n';
import { blobs } from '../../lib/db/blobs.ts';
import { repos } from '../../lib/db/repos.ts';
import type { DateKey, Photo } from '../../lib/db/entities.ts';
import { emitLogChange, TOAST_MS, useToast } from '../../lib/log';

/** Body progress photos: private, encrypted in the app's own photo store (`photos` + `blobs`, kind 'progress'), never uploaded. Included in backup and device sync like every other photo. */
const MAX_EDGE = 1280;
const t = (k: string) => i18n.t(k) as string;

/** Shrinks a picked image and re-encodes it as JPEG: smaller, and the camera's location and other metadata are dropped. */
async function prepareImage(file: Blob): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const blob: Blob | null = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
  if (!blob) throw new Error('encode');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: w, height: h };
}

export async function addBodyPhoto(file: Blob, date: DateKey): Promise<void> {
  try {
    const img = await prepareImage(file);
    const blobId = await blobs.put(img.bytes);
    await repos.photos.put({ date, kind: 'progress', blobId, mime: 'image/jpeg', width: img.width, height: img.height, tags: ['body'] } as never);
    emitLogChange('photos');
    useToast.getState().show(t('fit.photos.added'));
  } catch { useToast.getState().show(t('log.error')); }
}

/** Photos removed but still inside the Undo window: hidden at once, erased for good when the toast runs out. */
export const useHiddenPhotos = create<{ ids: ReadonlySet<string> }>()(() => ({ ids: new Set() }));
const setHidden = (id: string, on: boolean) => useHiddenPhotos.setState((s) => { const ids = new Set(s.ids); if (on) ids.add(id); else ids.delete(id); return { ids }; });

/** Remove with the app's one pattern: gone from view now, an Undo toast, and the encrypted bytes erased once the toast is over. */
export function removeBodyPhoto(p: Photo): void {
  setHidden(p.id, true);
  let undone = false;
  const timer = setTimeout(() => {
    if (undone) return;
    void (async () => { try { await blobs.remove(p.blobId); await repos.photos.remove(p.id); emitLogChange('photos'); } catch { /* stays hidden this session, comes back next time */ } setHidden(p.id, false); })();
  }, TOAST_MS + 500);
  useToast.getState().show(t('log.removed'), { expiresAt: Date.now() + TOAST_MS, undo: async () => { undone = true; clearTimeout(timer); setHidden(p.id, false); return true; } });
}

/** A decrypted photo as an object URL (made when shown, released when gone). */
export function usePhotoUrl(blobId: string | undefined, mime = 'image/jpeg'): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let gone = false; let made: string | null = null;
    setUrl(null);
    if (!blobId) return;
    void blobs.get(blobId).then((b) => { if (gone || !b) return; made = URL.createObjectURL(new Blob([b], { type: mime })); setUrl(made); }).catch(() => undefined);
    return () => { gone = true; if (made) URL.revokeObjectURL(made); };
  }, [blobId, mime]);
  return url;
}
