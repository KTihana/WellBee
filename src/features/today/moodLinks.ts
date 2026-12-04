import type { DateKey } from '../../lib/db/entities.ts';

/** Deep link into the Calendar: `#/calendar?view=day|month&date=YYYY-MM-DD&mood=1` (mood=1 switches the Mood overlay on). */
export const calendarMoodLink = (view: 'day' | 'month', date: DateKey) => `/calendar?view=${view}&date=${date}&mood=1`;
