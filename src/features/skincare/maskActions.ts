import i18n from '../../i18n';
import { logService, logUpdate, useToast, type UndoHandle } from '../../lib/log';
import type { DateKey, SkinProduct } from '../../lib/db/entities.ts';
import { usesLeft, type MaskUse } from '../../lib/skin/masks.ts';
import './maskStrings.ts';
import './strings.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;
const fail = () => useToast.getState().show(t('log.error'));
const both = (a: UndoHandle, b?: UndoHandle): UndoHandle => ({ expiresAt: a.expiresAt, undo: async () => { const ok = await a.undo(); if (b) await b.undo(); return ok; } });

/**
 * "Used tonight": one dated treat entry (`mask:<id>` kind in skinLog) and, for a single-use mask, one fewer left (the last one leaves the shelf through the shared Ran out prompt); a tube or jar only logs. One toast with ONE Undo that puts both back.
 * A mask is a treat: this never touches the routine, the Plan or the ticks.
 */
export async function usedTonight(p: SkinProduct, date: DateKey, name: string = p.name): Promise<void> {
  try {
    const left = usesLeft(p);
    const counted = left !== undefined && left > 0;
    const entry = await logService('skinLog').create({ kind: 'mask', date, maskId: p.id, maskCounted: counted });
    const pack = counted ? await logService('skinShelf').update(p.id, { packLeft: left! - 1 }) : undefined;
    useToast.getState().show(t(counted && left === 1 ? 'skin.mask.lastOne' : 'skin.mask.logged', { name }), both(entry.undo, pack?.undo));
  } catch { fail(); }
}

/** Move a recorded mask use to another date. */
export async function setMaskUseDate(id: string, date: DateKey): Promise<void> {
  await logUpdate('skinLog', id, { date }, t('skin.saved'));
}

/** Take a recorded use back (History): a counted pack gets its mask back. Undo restores both. */
export async function removeUse(u: MaskUse, product: SkinProduct | undefined): Promise<void> {
  try {
    const entry = await logService('skinLog').remove(u.id);
    const pack = u.counted && product ? await logService('skinShelf').update(product.id, { packLeft: (product.packLeft ?? 0) + 1 }) : undefined;
    useToast.getState().show(t('skin.mask.useRemoved'), both(entry.undo, pack?.undo));
  } catch { fail(); }
}
