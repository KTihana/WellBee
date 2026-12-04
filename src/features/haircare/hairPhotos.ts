import type { Photo } from '../../lib/db/entities.ts';
import { logService } from '../../lib/log';

/** Hair length photos: tag `area:hair-length`. Before they had their own kind they were saved as kind 'progress' (and showed up in Fitness > Photos). */
export const isHairPhoto = (p: Pick<Photo, 'tags'>): boolean => p.tags.includes('area:hair-length');

/** Quiet one-off repair: hair photos saved as 'progress' get kind 'hair'. Idempotent; returns how many were changed. */
export async function retagHairPhotos(): Promise<number> {
  const repo = logService('photos').repo;
  let n = 0;
  for (const p of await logService('photos').list()) {
    if (p.deletedAt || p.kind === 'hair' || !isHairPhoto(p)) continue;
    await repo.put({ ...p, kind: 'hair' }); n++;
  }
  return n;
}
