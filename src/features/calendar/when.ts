import type { RecurrenceRule, RoutineRepeat } from '../../lib/db/entities.ts';
import { isDaily } from '../../lib/routines.ts';
import { spreadWeekdays } from '../../lib/recurrence.ts';

export interface WhenLabels { wd: string[]; daily: string; every: (n: number) => string; day: (date: string) => string; perWeek: (n: number) => string; monthly: string }

/** Plain-words "when" of a schedule: "Mon, Wed, Fri · 18:00", "Every day · 07:30", "Tue 23 Nov". */
export function whenText(rule: RecurrenceRule | RoutineRepeat | undefined, time: string | undefined, startDate: string | undefined, l: WhenLabels): string {
  let rep = '';
  if (!rule || rule.kind === 'none') rep = startDate ? l.day(startDate) : '';
  else if (rule.kind === 'once') rep = l.day(rule.startDate);
  else if (isDaily(rule)) rep = l.daily;
  else if (rule.kind === 'weekdays') rep = [...rule.days].sort((a, b) => a - b).map((d) => l.wd[d - 1]).join(', ');
  else if (rule.kind === 'perWeek') rep = spreadWeekdays(rule.count).map((d) => l.wd[d - 1]).join(', ');
  else if (rule.kind === 'everyNDays') rep = l.every(rule.interval);
  else if (rule.kind === 'monthly') rep = l.monthly;
  return [rep, time].filter(Boolean).join(' · ');
}
