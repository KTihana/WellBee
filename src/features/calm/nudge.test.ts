import { describe, expect, it, vi, afterEach } from 'vitest';
import { dayOf, inBedtimeWindow, nudgeReason } from './nudge.ts';

const at = (hhmm: string, day = '2026-11-08') => new Date(`${day}T${hhmm}:00`);
afterEach(() => vi.useRealTimers());

describe('bedtime window (30 to 60 min before bed)', () => {
  it('default bedtime 23:00', () => {
    expect(inBedtimeWindow(at('21:59'))).toBe(false);
    expect(inBedtimeWindow(at('22:00'))).toBe(true);
    expect(inBedtimeWindow(at('22:30'))).toBe(true);
    expect(inBedtimeWindow(at('22:31'))).toBe(false);
    expect(inBedtimeWindow(at('23:30'))).toBe(false);
  });
  it('handles bedtime after midnight', () => { expect(inBedtimeWindow(at('23:40'), '00:30')).toBe(true); expect(inBedtimeWindow(at('22:00'), '00:30')).toBe(false); });
});

describe('nudge rules', () => {
  it('nothing by default', () => { expect(nudgeReason({ now: at('14:00') })).toBeNull(); });
  it('low evening mood', () => {
    expect(nudgeReason({ now: at('19:00'), lowMoodEvening: true })).toBe('mood');
    expect(nudgeReason({ now: at('12:00'), lowMoodEvening: true })).toBeNull(); // not evening yet
  });
  it('close to bedtime, using the profile bedtime', () => {
    expect(nudgeReason({ now: at('22:15'), bedTime: '23:00' })).toBe('bedtime');
    expect(nudgeReason({ now: at('22:15'), bedTime: '22:00' })).toBeNull();
  });
  it('busy calendar day with 4+ items', () => {
    expect(nudgeReason({ now: at('10:00'), itemsToday: 3 })).toBeNull();
    expect(nudgeReason({ now: at('10:00'), itemsToday: 4 })).toBe('busy');
  });
  it('mood wins over bedtime over busy', () => {
    expect(nudgeReason({ now: at('22:15'), lowMoodEvening: true, itemsToday: 5 })).toBe('mood');
    expect(nudgeReason({ now: at('22:15'), itemsToday: 5 })).toBe('bedtime');
  });
  it('stress High (4 of 5) or more, any time of day', () => {
    expect(nudgeReason({ now: at('10:00'), stress: 3 })).toBeNull();
    expect(nudgeReason({ now: at('10:00'), stress: 4 })).toBe('stress');
    expect(nudgeReason({ now: at('10:00'), stress: 5, itemsToday: 5 })).toBe('stress');
  });
  it('late luteal with a low mood', () => {
    expect(nudgeReason({ now: at('10:00'), lutealLowMood: true })).toBe('luteal');
    expect(nudgeReason({ now: at('10:00'), lutealLowMood: false })).toBeNull();
    expect(nudgeReason({ now: at('10:00'), lutealLowMood: true, stress: 4 })).toBe('stress');
  });
  it('no bedtime nudge while Sleep is hidden', () => {
    expect(nudgeReason({ now: at('22:15'), bedTime: '23:00', sleepHidden: true })).toBeNull();
    expect(nudgeReason({ now: at('22:15'), bedTime: '23:00', sleepHidden: true, itemsToday: 4 })).toBe('busy');
    expect(nudgeReason({ now: at('22:15'), bedTime: '23:00', sleepHidden: false })).toBe('bedtime');
  });
  it('never during a live workout', () => {
    expect(nudgeReason({ now: at('22:15'), stress: 4, lutealLowMood: true, itemsToday: 9, lowMoodEvening: true, liveWorkout: true })).toBeNull();
  });
  it('still at most once a day for the new reasons', () => {
    expect(nudgeReason({ now: at('10:00'), stress: 4, handledDay: dayOf(at('10:00')) })).toBeNull();
    expect(nudgeReason({ now: at('10:00', '2026-11-09'), stress: 4, handledDay: '2026-11-08' })).toBe('stress');
  });
  it('dismissed (or started) today stays hidden today, returns tomorrow (fake clock)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(at('22:15'));
    const handledDay = dayOf(new Date());
    expect(nudgeReason({ now: new Date(), handledDay })).toBeNull();
    vi.setSystemTime(at('22:15', '2026-11-09'));
    expect(nudgeReason({ now: new Date(), handledDay })).toBe('bedtime');
  });
});
