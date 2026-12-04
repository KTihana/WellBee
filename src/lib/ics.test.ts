import { describe, expect, it } from 'vitest';
import { occurrencesInRange } from './calendar.ts';
import type { CalendarItem } from './db/entities.ts';
import { buildIcs, foldLine } from './ics.ts';

const item = (o: Partial<CalendarItem>): CalendarItem => ({ id: 'a', createdAt: '', updatedAt: '', title: 'Walk', type: 'workout', recurrence: { kind: 'once', startDate: '2026-11-09' }, ...o });
const NOW = new Date('2026-11-12T10:00:00Z');

describe('buildIcs', () => {
  it('writes timed events as floating local time with an end, and all-day as DATE', () => {
    const occ = occurrencesInRange([item({ time: '23:30', durationMin: 45 }), item({ id: 'b', title: 'Dentist' })], [], '2026-11-09', '2026-11-09');
    const ics = buildIcs(occ, (o) => o.item.title, NOW);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART:20261109T233000');
    expect(ics).toContain('DTEND:20261110T001500'); // crosses midnight
    expect(ics).toContain('DTSTART;VALUE=DATE:20261109');
    expect(ics).toContain('DTEND;VALUE=DATE:20261110');
    expect(ics).toContain('DTSTAMP:20261112T100000Z');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
  it('expands a weekly series and leaves out skipped days; one-day overrides use their own time and title', () => {
    const it1 = item({ time: '18:00', recurrence: { kind: 'weekdays', startDate: '2026-11-09', days: [1, 3] } });
    const rows = [
      { id: 'c1', createdAt: '', updatedAt: '', itemId: 'a', date: '2026-11-11', status: 'skipped' as const },
      { id: 'c2', createdAt: '', updatedAt: '', itemId: 'a', date: '2026-11-16', status: 'moved' as const, movedTo: '2026-11-17', override: { title: 'Long walk', time: '07:00' } },
    ];
    const ics = buildIcs(occurrencesInRange([it1], rows, '2026-11-09', '2026-11-18'), (o) => o.item.title, NOW);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3); // Mon 9, (Wed 11 skipped), Tue 17 moved, Wed 18
    expect(ics).not.toContain('DTSTART:20261111T');
    expect(ics).toContain('DTSTART:20261117T070000');
    expect(ics).toContain('SUMMARY:Long walk');
  });
  it('escapes text and adds an alarm for reminders', () => {
    const ics = buildIcs(occurrencesInRange([item({ time: '08:00', remindMin: 10, note: 'a, b; c\nd' })], [], '2026-11-09', '2026-11-09'), () => 'Rest, relax', NOW);
    expect(ics).toContain('SUMMARY:Rest\\, relax');
    expect(ics).toContain('DESCRIPTION:a\\, b\; c\\nd');
    expect(ics).toContain('TRIGGER:-PT10M');
  });
});

describe('foldLine', () => {
  it('folds long lines without splitting characters', () => {
    const f = foldLine(`SUMMARY:${'š'.repeat(60)}`);
    expect(f.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(f.replace(/\r\n /g, '')).toBe(`SUMMARY:${'š'.repeat(60)}`);
  });
});
