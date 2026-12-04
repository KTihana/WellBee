import { describe, expect, it } from 'vitest';
import type { Profile } from './db/entities.ts';
import { DEFAULT_PROFILE, mergeProfiles } from './profile.ts';

const P = (o: Partial<Profile>, at: string): Profile => ({ ...DEFAULT_PROFILE, id: 'main', createdAt: at, updatedAt: at, ...o } as Profile);

describe('mergeProfiles (first sync of a device with a group)', () => {
  const phone = P({ goals: ['sleep', 'cycle'], allergies: ['nuts'], equipment: ['bands'], bedTime: '22:30', lastPeriodStart: '2026-10-20', heightCm: 168, asked: { sleepTimes: 'answered', skin: 'dismissed' }, setupDoneAt: '2026-10-01T00:00:00.000Z' }, '2026-10-01T00:00:00.000Z');
  const laptop = P({ goals: ['energy'], heightCm: 170, asked: { skin: 'answered' }, setupDoneAt: '2026-11-10T00:00:00.000Z' }, '2026-11-10T00:00:00.000Z');

  it('is the same whichever side is "local"', () => {
    expect(mergeProfiles(phone, laptop)).toEqual(mergeProfiles(laptop, phone));
  });
  it('unites lists, keeps answers over defaults and blanks, and the newer answer when both answered', () => {
    const m = mergeProfiles(phone, laptop);
    expect(m.goals).toEqual(['energy', 'sleep', 'cycle']);
    expect(m.allergies).toEqual(['nuts']);
    expect(m.equipment).toEqual(['bands']);
    expect(m.bedTime).toBe('22:30');          // laptop still has the default
    expect(m.lastPeriodStart).toBe('2026-10-20');
    expect(m.heightCm).toBe(170);             // both answered: newer wins
    expect(m.asked).toEqual({ sleepTimes: 'answered', skin: 'answered' });
    expect(m.setupDoneAt).toBe('2026-10-01T00:00:00.000Z');
    expect(m.createdAt).toBe('2026-10-01T00:00:00.000Z');
  });
  it('an empty profile adds nothing and removes nothing', () => {
    const empty = P({}, '2026-11-10T00:00:00.000Z');
    const m = mergeProfiles(empty, phone);
    for (const k of ['goals', 'allergies', 'equipment', 'bedTime', 'lastPeriodStart', 'heightCm', 'asked'] as const) expect(m[k]).toEqual(phone[k]);
  });
});
