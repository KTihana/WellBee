import i18n from '../../i18n';
import { logService, useToast } from '../../lib/log';
import { fullName } from '../products/draft.ts';
import type { ForYouItem } from './useForYou.ts';
import './forYouStrings.ts';

/** "Add to list": the suggestion moves onto the shopping list (the supplement list or its section's list, shown together on the Nutrition list); one toast, one Undo. */
export async function addSuggestedToList(item: ForYouItem): Promise<void> {
  const e = item.entry;
  if (!e) return;
  try {
    const svc = logService('shoppingList');
    const same = (await svc.list()).some((x) => !x.checked && x.kind === e.kind && x.name.trim().toLowerCase() === e.name.trim().toLowerCase());
    if (same) return;
    const r = await svc.create({ name: e.name, note: e.note, checked: false, kind: e.kind, source: 'suggested', ...(e.product ? { product: e.product } : {}) } as never);
    useToast.getState().show(i18n.t('forYou.listed', { name: fullName(e.name, e.product?.brand) }) as string, r.undo);
  } catch { useToast.getState().show(i18n.t('log.error') as string); }
}
