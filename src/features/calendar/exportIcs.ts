import { isSampleMode } from '../../lib/sample/mode.ts';
import { saveFile } from '../../lib/pdf/save.ts';
import { occurrencesInRange } from '../../lib/calendar.ts';
import { buildIcs } from '../../lib/ics.ts';
import { addDays } from '../../lib/recurrence.ts';
import { logService } from '../../lib/log';
import { dayKey } from '../water/water.ts';
import { routineLabel } from '../fitness/names.ts';

export const EXPORT_DAYS = 120;

/** The .ics text for everything planned from today on (nothing is sent anywhere). */
export async function upcomingIcs(today = dayKey(), days = EXPORT_DAYS): Promise<string> {
  const to = addDays(today, days);
  const [items, rows] = await Promise.all([logService('calendarItems').list(), logService('calendarCompletions').repo.byDateRange(addDays(today, -366), to)]);
  return buildIcs(occurrencesInRange(items, rows, today, to), (o) => routineLabel(o.item.routineId, o.item.title));
}

/** Save the upcoming items as a file on this device. */
export async function downloadIcs(): Promise<void> {
  if (isSampleMode()) return; // made-up data is never exported
  await saveFile(new TextEncoder().encode(await upcomingIcs()), 'wellbee-calendar.ics', 'text/calendar;charset=utf-8', 10_000);
}
