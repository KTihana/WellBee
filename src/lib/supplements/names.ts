import i18n from '../../i18n';
import { DEFAULT_STACK, DNA_SUGGESTION, GUIDE_EXTRAS } from './stack.ts';

/** Ready-made supplement names (the pre-filled stack, the guide extras and the DNA suggestions) in both languages. */
const READY: { en: string; hr: string }[] = [...DEFAULT_STACK, ...GUIDE_EXTRAS, ...Object.values(DNA_SUGGESTION)];
const BY_NAME = new Map<string, { en: string; hr: string }>();
for (const r of READY) { BY_NAME.set(r.en.trim().toLowerCase(), r); BY_NAME.set(r.hr.trim().toLowerCase(), r); }

/** Screen name of a supplement: a ready-made one (stored in either language) follows the app language; a name she typed stays as written. */
export function suppLabel(name: string, lang: string = i18n.language): string {
  const r = BY_NAME.get(name.trim().toLowerCase());
  return r ? (lang.startsWith('hr') ? r.hr : r.en) : name;
}
