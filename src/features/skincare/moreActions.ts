import i18n from '../../i18n';
import { blobs } from '../../lib/db/blobs.ts';
import { repos } from '../../lib/db/repos.ts';
import type { DateKey, Photo, SkinArea, SkinLogEntry, SkinProduct } from '../../lib/db/entities.ts';
import { emitLogChange, logCreate, logRemove, logService, logUpdate, useToast } from '../../lib/log';
import { nextNeedle, treatmentsOf } from '../../lib/skin/treatments.ts';
import { putOnceOnCalendar } from '../calendar/routines.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import type { NeedleExtra } from './needleApi.ts';
import { addProduct, removeProduct } from './actions.ts';
import './moreStrings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const fail = () => useToast.getState().show(t('log.error'));
const repo = () => logService('skinLog').repo;

/* ---------- microneedling (other treatment types already stored are kept, just not shown) ---------- */
/** The record of a session, or undefined when it is gone (deleted here or on another device): writes to a missing one do nothing. */
const sessionRec = async (id: string) => { const cur = await repo().get(id); return cur && !cur.deletedAt && cur.kind === 'treatment' ? cur : undefined; };

export async function updateSession(id: string, patch: { date?: DateKey; depth?: number | null; setting?: 'home' | 'clinic' | null; needle?: string | null; product?: string | null; spots?: string[] | null }): Promise<void> {
  try {
    const cur = await sessionRec(id);
    if (!cur) return;
    const next: Record<string, unknown> = { ...cur };
    if (patch.date) next.date = patch.date;
    for (const k of ['depth', 'setting', 'needle', 'product'] as const) if (k in patch) { if (patch[k]) next[k] = patch[k]; else delete next[k]; }
    if ('spots' in patch) { if (patch.spots?.length) next.spots = patch.spots; else delete next.spots; }
    await logService('skinLog').update(id, next as never); emitLogChange('skinLog');
    await syncNextSession();
  } catch { fail(); }
}
/** The redness check of a session for one day after it (one tap; the same tap clears it). */
export async function setRedness(id: string, offset: number, level: 'none' | 'mild' | 'red' | 'veryRed' | null): Promise<void> {
  try {
    const cur = await sessionRec(id);
    if (!cur) return;
    const r = { ...(cur.redness ?? {}) } as Record<string, string>;
    if (level) r[String(offset)] = level; else delete r[String(offset)];
    await logService('skinLog').update(id, { redness: r } as never); emitLogChange('skinLog');
  } catch { fail(); }
}
export const logSession = async (date: DateKey, depth?: number, setting?: 'home' | 'clinic', extra?: NeedleExtra) => {
  await logCreate('skinLog', {
    kind: 'treatment',
    date,
    treatment: 'microneedling',
    ...(depth ? { depth } : {}),
    ...(setting ? { setting } : {}),
    ...(extra?.needle ? { needle: extra.needle } : {}),
    ...(extra?.product ? { product: extra.product } : {}),
    ...(extra?.spots?.length ? { spots: extra.spots } : {}),
  } as never, t('skin.treat.logged'));
  await syncNextSession();
  if (extra?.addToCal) {
    const nn = nextNeedle(treatmentsOf(await logService('skinLog').list()));
    if (nn) await putOnceOnCalendar({ id: calId(nn.last.id), date: nn.due, title: t('skin.treat.calTitle') }, t('skin.treat.calTitle'), nn.due);
  }
};
export const removeTreatment = async (id: string) => { await logRemove('skinLog', id, t('skin.treat.removed')); await syncNextSession(); };
/** Her own gap to the next session (weeks), kept on the newest session. */
export async function setNeedleWeeks(id: string, weeks: number): Promise<void> {
  try {
    if (!(await sessionRec(id))) return;
    await logService('skinLog').update(id, { weeks } as never); emitLogChange('skinLog');
    await syncNextSession();
  } catch { fail(); }
}

/** The calendar item of the next session (one-off, put on the Calendar by the shared toggle). */
export const calId = (treatmentId: string) => `skin-next-${treatmentId}`;
const CAL_PREFIX = 'skin-next-';

/**
 * Keeps the calendar item of the next session true to the sessions: a session added, moved, deleted or given another gap moves the existing item
 * to the new due day, and one that belongs to a session that is no longer the newest (or is gone) is taken off. It never puts a new item on the Calendar
 * (that is the toggle's job). Quiet (no toast) and safe to call any number of times.
 */
export async function syncNextSession(): Promise<void> {
  try {
    const cal = logService('calendarItems');
    const mine = (await cal.list()).filter((i) => i.id.startsWith(CAL_PREFIX) && !i.deletedAt);
    if (!mine.length) return;
    const nn = nextNeedle(treatmentsOf(await logService('skinLog').list()));
    for (const it of mine) {
      if (!nn || it.id !== calId(nn.last.id)) await cal.remove(it.id);
      else if (it.recurrence.startDate !== nn.due) await cal.update(it.id, { recurrence: { ...it.recurrence, startDate: nn.due } } as never);
    }
    emitLogChange('calendarItems');
  } catch { /* the toggle still shows what is on the Calendar */ }
}

/* ---------- body, lips and hands ---------- */
export const ADDON_AREAS: readonly SkinArea[] = ['body', 'lips', 'hands'];
export const addOnUse = (a: SkinArea): 'pm' | 'both' => (a === 'body' ? 'pm' : 'both');
/** The switch: on adds a plain product with its default name (editable from the shelf), off takes it away (Undo in the toast). */
export async function setAddOn(area: SkinArea, on: boolean, current: readonly SkinProduct[]): Promise<void> {
  const have = current.find((p) => p.area === area);
  if (on && !have) await addProduct({ name: t(`skin.addon.name.${area}`), type: 'moisturiser', area, use: addOnUse(area) });
  else if (!on && have) await removeProduct(have);
}

/* ---------- progress photos: kept on the device, encrypted like every other photo (store `photos` + `blobs`) ---------- */
export const PHOTO_MAX_EDGE = 1280;

/** Shrinks a picked image and re-encodes it as JPEG: smaller, and the camera's location and other metadata are dropped. */
export async function prepareImage(file: Blob): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, PHOTO_MAX_EDGE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const blob: Blob | null = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
  if (!blob) throw new Error('encode');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: w, height: h };
}

export async function addPhoto(file: Blob, date: DateKey, area?: string, kind: Photo['kind'] = 'skin'): Promise<string | undefined> {
  try {
    const img = await prepareImage(file);
    const blobId = await blobs.put(img.bytes);
    const saved = await repos.photos.put({ date, kind, blobId, mime: 'image/jpeg', width: img.width, height: img.height, tags: area ? [`area:${area}`] : [] } as never);
    emitLogChange('photos');
    useToast.getState().show(t('skin.photos.added'));
    return saved.id;
  } catch { fail(); return undefined; }
}
export async function setPhotoDate(id: string, date: DateKey): Promise<void> {
  await logUpdate('photos', id, { date }, t('skin.saved'));
}
export async function removePhoto(p: Photo): Promise<void> {
  // the shared remove: soft delete with an Undo toast; the encrypted bytes go once the Undo window has passed
  try {
    await logRemove('photos', p.id, t('skin.photos.removed'));
    window.setTimeout(() => {
      void logService('photos').get(p.id).then(async (r) => {
        if (r) return;
        const all = await logService('photos').list();
        if (!all.some((x) => x.blobId === p.blobId)) return blobs.remove(p.blobId);
      }).catch(() => undefined);
    }, 7000);
  } catch { fail(); }
}

/** A finished guided massage is kept per day (`massage:<id>`: date and minutes), so the history can show it. */
export async function logMassage(minutes: number, date: DateKey = dayKeyOf()): Promise<void> {
  try { await repo().put({ kind: 'massage', date, minutes } as never); emitLogChange('skinLog'); } catch { /* the finish screen already said it */ }
}
