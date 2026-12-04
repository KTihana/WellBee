import type { CalendarItem, DateKey, Routine } from '../../lib/db/entities.ts';
import type { TeethSlot } from '../../lib/db/teeth-entities.ts';
import type { When } from '../../lib/skin/routine.ts';

/**
 * What a routine-type Calendar item opens: the section whose steps and ticks it shows. Pure, so it is tested without a screen.
 * - `skin`: Morning / Evening (`skin-am`, `skin-pm`)  - `hair`: a wash day (`hair-care`, or a logged wash)
 * - `teeth`: a finished slot (`teeth:<date>:<slot>`)   - `fitness`: a workout routine  - `steps`: any other routine with steps (wind-down ...)
 * Anything else (one-off events, check-ups, a routine without steps) is `null` and keeps the plain item sheet.
 */
export type RoutineTarget =
  | { kind: 'skin'; when: When }
  | { kind: 'hair' }
  | { kind: 'teeth'; slot: TeethSlot }
  | { kind: 'fitness'; routineId: string }
  | { kind: 'steps'; routineId: string };

const SLOTS: readonly string[] = ['am', 'mid', 'pm'];

export function routineTarget(item: Pick<CalendarItem, 'id' | 'type' | 'routineId'>, routine?: Pick<Routine, 'kind' | 'steps'>): RoutineTarget | null {
  if (item.id === 'skin-am' || item.routineId === 'morning' || item.routineId === 'skin-am') return { kind: 'skin', when: 'am' };
  if (item.id === 'skin-pm' || item.routineId === 'evening' || item.routineId === 'skin-pm') return { kind: 'skin', when: 'pm' };
  if (item.id === 'hair-care' || item.id.startsWith('hairwash:') || item.routineId === 'hair-care') return { kind: 'hair' };
  if (item.id.startsWith('teeth:')) { const slot = item.id.split(':')[2]; return SLOTS.includes(slot) ? { kind: 'teeth', slot: slot as TeethSlot } : null; }
  if (item.routineId && routine && routine.steps.length > 0) return item.type === 'workout' ? { kind: 'fitness', routineId: item.routineId } : { kind: 'steps', routineId: item.routineId };
  if (item.type === 'skincare') {
    const t = ((item as { title?: string }).title ?? '').toLowerCase();
    if (t.includes('morn') || t.includes('jutr')) return { kind: 'skin', when: 'am' };
    if (t.includes('even') || t.includes('večer') || t.includes('night')) return { kind: 'skin', when: 'pm' };
  }
  return null;
}

/** Where "Open in ..." goes: the section, on that day where the section can show a day. */
export function sectionPath(target: RoutineTarget, date: DateKey): string {
  switch (target.kind) {
    case 'skin': return `/skincare/plan?day=${date}`;
    case 'hair': return `/haircare/plan?day=${date}`;
    case 'teeth': return '/teeth';
    case 'fitness': return '/fitness';
    default: return '/calendar';
  }
}
