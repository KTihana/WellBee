import { useTranslation } from 'react-i18next';
import { CalendarPlus } from 'lucide-react';
import i18n from '../../i18n';
import type { Routine, RoutineKind, RoutineRepeat } from '../../lib/db/entities.ts';
import { newId } from '../../lib/db/ids.ts';
import { logService } from '../../lib/log';
import { spreadWeekdays } from '../../lib/recurrence.ts';
import { dayKey } from '../water/water.ts';
import type { WhenLabels } from './when.ts';
import { useWhenLabels } from './AddToCalendarButton.tsx';
import { createRoutine, putOnCalendar } from './routines.ts';

/** A WellBee routine suggestion. It is only a suggestion: nothing reaches the Calendar until "Add" is tapped. */
export interface Suggestion { key: string; kind: RoutineKind; time: string; durationMin: number; repeat: RoutineRepeat; steps: string[] }

export const SUGGESTIONS: Suggestion[] = [
  { key: 'stretch', kind: 'custom', time: '07:30', durationMin: 10, repeat: { kind: 'everyNDays', interval: 1 }, steps: ['neck', 'hips', 'fold'] },
  { key: 'walk', kind: 'workout', time: '18:00', durationMin: 30, repeat: { kind: 'weekdays', days: spreadWeekdays(3) }, steps: [] },
];

/** The stable routine id of a suggestion: once it exists (used, edited or removed), the suggestion is not offered again. */
export const suggestionId = (key: string) => `suggest-${key}`;

/** Suggestions not used yet, given the ids of all routines (including removed ones are simply absent, so they come back once). */
export function openSuggestions(routines: Pick<Routine, 'id'>[], all: Suggestion[] = SUGGESTIONS): Suggestion[] {
  const have = new Set(routines.map((r) => r.id));
  return all.filter((s) => !have.has(suggestionId(s.key)));
}

export function draftFor(s: Suggestion): Omit<Routine, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    kind: s.kind, name: i18n.t(`routines.sug.${s.key}.name`), source: 'wellbee', defaultTime: s.time, defaultDurationMin: s.durationMin, defaultRepeat: s.repeat,
    steps: s.steps.map((k) => ({ id: newId(), title: i18n.t(`routines.sug.${s.key}.step.${k}`) })),
  };
}

/** "Add": create the routine (stable id) and put it on the calendar in one tap. */
export async function useSuggestion(s: Suggestion, labels?: WhenLabels): Promise<void> {
  const draft = draftFor(s);
  const seeded = await logService('routines').seed({ ...draft, id: suggestionId(s.key) });
  if (seeded) { await putOnCalendar(seeded, dayKey(), labels); return; }
  const r = await createRoutine(draft); if (r) await putOnCalendar(r, dayKey(), labels); // it was removed before: make a fresh one
}

/** The "Add" button of a suggestion row. */
export function UseSuggestion({ sg }: { sg: Suggestion }) {
  const { t } = useTranslation();
  const name = t(`routines.sug.${sg.key}.name`);
  const labels = useWhenLabels();
  return (
    <button type="button" className="routine-toggle" onClick={() => void useSuggestion(sg, labels)} aria-label={t('routines.toggleOn', { name })} data-testid="routine-use">
      <CalendarPlus className="routine-toggle__check" aria-hidden="true" />{t('routines.addShort')}
    </button>
  );
}
