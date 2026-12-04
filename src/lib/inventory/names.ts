import i18n from '../../i18n';
import foods from '../../data/foods/price-foods.json';
import { suppLabel } from '../supplements/names.ts';
import { STARTER_USUALS } from './usuals.ts';

const READY = new Map<string, { en: string; hr: string }>();
for (const f of foods as { en: string; hr: string }[]) { READY.set(f.en.trim().toLowerCase(), f); READY.set(f.hr.trim().toLowerCase(), f); }
for (const u of STARTER_USUALS) { READY.set(u.en.trim().toLowerCase(), u); READY.set(u.hr.trim().toLowerCase(), u); }

/** Screen name of an Inventory or shopping-list item: a ready-made name (price list, starter usuals, supplements) follows the app language; her own wording stays. */
export function itemLabel(name: string, lang: string = i18n.language): string {
  const r = READY.get(name.trim().toLowerCase());
  return r ? (lang.startsWith('hr') ? r.hr : r.en) : suppLabel(name, lang);
}
