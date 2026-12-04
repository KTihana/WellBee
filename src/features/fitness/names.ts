import i18n from '../../i18n';
import { exerciseByName, exerciseName } from '../../lib/fitness/library.ts';
import './strings.ts';
import '../sleep/strings.ts';

/**
 * Display names that follow the app language. Stored text stays as written (starters are stored records with ids `starter-<key>`);
 * only the screen text is translated, and only while the name is still the ready-made one (not renamed by her).
 */
const NAME_KEYS = ['leg', 'full', 'knee', 'incline', 'easy'] as const;
/** Earlier HR/EN spellings that may still be stored. */
const LEGACY: Record<string, string> = { 'dan nogu': 'leg', 'donji dio tijela, štedi koljena': 'knee', 'hod uzbrdo na traci': 'incline', 'zone 2 walk': 'easy', 'hod u zoni 2': 'easy' };
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Key of the ready-made name `title` is (any language), or undefined when it is her own wording. */
export function starterNameKey(title: string): string | undefined {
  for (const k of NAME_KEYS) for (const lng of ['en', 'hr']) if (same(title, i18n.t(`fit.names.${k}`, { lng }))) return k;
  return LEGACY[title.trim().toLowerCase()];
}

/** The evening wind-down (sleep.wd.*): its routine name and step titles are stored in the language they were created in. */
const WD_KEYS = ['name', 'lights', 'skincare', 'supplements', 'breathing'] as const;
function windDownKey(text: string): string | undefined {
  for (const k of WD_KEYS) for (const lng of ['en', 'hr']) if (same(text, i18n.t(`sleep.wd.${k}`, { lng }))) return k;
  return undefined;
}

/** Routine or calendar-item title: ready-made starters and the wind-down follow the app language, anything she named herself stays. */
export function routineLabel(routineId: string | undefined, title: string): string {
  const wd = windDownKey(title);
  if (wd === 'name') return i18n.t('sleep.wd.name');
  if (!routineId?.startsWith('starter-')) return title;
  const k = starterNameKey(title);
  return k ? i18n.t(`fit.names.${k}`) : title;
}

/** Title with no routine id at hand (reminder notifications): any ready-made name in either language, in the app language. */
export function readyTitle(title: string): string {
  const k = starterNameKey(title);
  if (k) return i18n.t(`fit.names.${k}`);
  const wd = windDownKey(title);
  return wd === 'name' ? i18n.t('sleep.wd.name') : title;
}

/** Exercise name in the app language when it is a library exercise (either language stored), else as written. */
export function exLabel(name: string): string {
  const e = exerciseByName(name);
  if (e) return exerciseName(e, i18n.language);
  const wd = windDownKey(name);
  return wd && wd !== 'name' ? i18n.t(`sleep.wd.${wd}`) : name;
}
