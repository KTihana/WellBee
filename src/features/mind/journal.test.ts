import { describe, expect, it } from 'vitest';
import type { VentEntry } from '../../lib/db/entities.ts';
import { JOURNAL_SHOWN, journalList, journalShown } from './journal.ts';

const e = (i: number, text = `t${i}`, extra: Partial<VentEntry> = {}): VentEntry => ({ id: `e${i}`, date: `2026-11-${String(10 + (i % 10)).padStart(2, '0')}`, time: '10:00', text, createdAt: '', updatedAt: '', ...extra } as VentEntry);

describe('journal slice', () => {
  const many = Array.from({ length: 22 }, (_, i) => e(i));
  it('lists newest first and skips removed entries', () => {
    const l = journalList([e(1), e(5, 'x', { deletedAt: 'z' } as never), e(3)], '');
    expect(l.map((x) => x.id)).toEqual(['e3', 'e1']);
  });
  it('shows the newest 7 and offers Show all', () => {
    const r = journalShown(journalList(many, ''), false);
    expect(r.shown).toHaveLength(JOURNAL_SHOWN); expect(r.more).toBe(true);
  });
  it('shows everything when 7 or fewer', () => {
    const r = journalShown(journalList(many.slice(0, 7), ''), false);
    expect(r.shown).toHaveLength(7); expect(r.more).toBe(false);
  });
  it('a search shows every match', () => {
    const l = journalList(many, 't1');
    const r = journalShown(l, true);
    expect(r.shown).toHaveLength(l.length); expect(r.more).toBe(false);
  });
});

import { recentWhat } from './practiceRows.ts';
describe('recent list middle column', () => {
  it('shows the type only when it is not the default', () => {
    expect(recentWhat('cold', 'shower')).toBe(false);
    expect(recentWhat('cold', undefined)).toBe(false);
    expect(recentWhat('cold', 'bath')).toBe(true);
    expect(recentWhat('meditation', undefined)).toBe(false);
    expect(recentWhat('meditation', 'breath')).toBe(true);
  });
});
