import { describe, expect, it } from 'vitest';
import type { MoodEntry } from '../../lib/db/entities.ts';
import { moodColour } from '../today/scales.ts';
import { latestMoodByDay, moodStamp } from './moodDay.ts';

const e = (o: Partial<MoodEntry> & Pick<MoodEntry, 'date' | 'mood'>): MoodEntry => ({ id: o.date + o.mood, colour: '#123456', tags: [], createdAt: '2026-11-01T00:00:00Z', updatedAt: '', ...o });

describe('latestMoodByDay', () => {
  it('uses the latest mood of each day and the shared palette colour', () => {
    const m = latestMoodByDay([e({ date: '2026-11-08', mood: 'low', time: '09:00' }), e({ date: '2026-11-08', mood: 'good', time: '21:00' }), e({ date: '2026-11-09', mood: 'rough' })]);
    expect(m.get('2026-11-08')).toEqual({ mood: 'good', colour: moodColour('good') });
    expect(m.get('2026-11-09')?.mood).toBe('rough');
    expect(m.size).toBe(2);
  });
  it('uses the neutral colour for unknown moods and ignores deleted entries', () => {
    const m = latestMoodByDay([e({ date: '2026-11-08', mood: 'calm' }), e({ date: '2026-11-08', mood: 'great', time: '22:00', deletedAt: 'x' })]);
    expect(m.get('2026-11-08')).toEqual({ mood: 'calm', colour: moodColour('calm') });
  });
});

describe('moodStamp (logging a mood for a day)', () => {
  const today = '2026-11-09';
  it('uses the current time for today and 20:00 for a past day', () => {
    expect(moodStamp(today, today, '14:05', [])).toEqual({ date: today, time: '14:05' });
    expect(moodStamp('2026-11-06', today, '14:05', [])).toEqual({ date: '2026-11-06', time: '20:00' });
  });
  it('never allows a future day', () => {
    expect(moodStamp('2026-11-10', today, '14:05', [])).toBeNull();
  });
  it('a new entry for a past day still wins over a later one already there', () => {
    const old = e({ date: '2026-11-06', mood: 'low', time: '21:30' });
    const stamp = moodStamp('2026-11-06', today, '14:05', [old])!;
    expect(stamp.time).toBe('21:30');
    const added = e({ id: 'n', date: stamp.date, mood: 'good', time: stamp.time, createdAt: '2026-11-09T10:00:00Z' });
    expect(latestMoodByDay([old, added]).get('2026-11-06')?.mood).toBe('good');
  });
  it('ignores deleted entries and other days', () => {
    const rows = [e({ date: '2026-11-06', mood: 'low', time: '22:00', deletedAt: 'x' }), e({ date: '2026-11-05', mood: 'low', time: '23:00' })];
    expect(moodStamp('2026-11-06', today, '14:05', rows)!.time).toBe('20:00');
  });
  it('a mood changed during today: the latest wins', () => {
    const am = e({ date: today, mood: 'low', time: '09:00' });
    const pm = e({ id: 'p', mood: 'good', ...moodStamp(today, today, '15:00', [am])! });
    expect(latestMoodByDay([am, pm]).get(today)?.mood).toBe('good');
  });
});
