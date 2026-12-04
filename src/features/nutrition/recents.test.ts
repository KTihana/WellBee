import { describe, expect, it } from 'vitest';
import type { FoodLogEntry } from '../../lib/db/entities.ts';
import { eatingOutEntry } from './diary.ts';
import { quickEntry } from './quickAdd.ts';
import { entryFromRecent, rankRecents } from './recents.ts';

let n = 0;
const entry = (o: Partial<FoodLogEntry> & { date: string; name: string }): FoodLogEntry => ({
  id: `r${++n}`, createdAt: `${o.date}T08:00:00.000Z`, updatedAt: `${o.date}T08:00:00.000Z`, meal: 'breakfast', grams: 100, kcal: 100, source: 'manual',
  nutrients: { kcal: 100 }, foodRef: { kind: 'food', id: `u-${o.name}` }, time: '08:00', ...o,
});
const full = (e: ReturnType<typeof quickEntry>, date: string): FoodLogEntry => ({ ...e, id: `r${++n}`, createdAt: `${date}T08:00:00.000Z`, updatedAt: `${date}T08:00:00.000Z` } as FoodLogEntry);

describe('recents in the search', () => {
  it('covers foods, recipes, ate out and Just calories, one row each, with the last amount', () => {
    const es = [
      entry({ date: '2026-11-12', name: 'Oats', grams: 40 }), entry({ date: '2026-11-13', name: 'Oats', grams: 55 }),
      entry({ date: '2026-11-13', name: 'Soup', foodRef: { kind: 'recipe', id: 'rec1' }, servings: 1 }),
      full(eatingOutEntry('breakfast', 'M', '2026-11-13', '09:00', 'Ate out'), '2026-11-13'),
      full(quickEntry({ kcal: 300, name: 'Porridge' }, 'breakfast', '2026-11-13', '09:10', 'Quick'), '2026-11-13'),
    ];
    const r = rankRecents(es, 'breakfast');
    expect(r.map((c) => c.entry.name).sort()).toEqual(['Ate out', 'Oats', 'Porridge', 'Soup']);
    expect(r[0].entry.name).toBe('Oats'); // two days beats one
    expect(r[0].entry.grams).toBe(55);
  });
  it('ranks for the meal: foods had in this meal first, then frequency, then recency; deleted entries never', () => {
    const es = [
      entry({ date: '2026-11-10', name: 'Rice', meal: 'lunch' }), entry({ date: '2026-11-11', name: 'Rice', meal: 'lunch' }), entry({ date: '2026-11-12', name: 'Rice', meal: 'lunch' }),
      entry({ date: '2026-11-12', name: 'Toast', meal: 'breakfast' }),
      entry({ date: '2026-11-13', name: 'Ghost', meal: 'breakfast', deletedAt: 'x' }),
    ];
    expect(rankRecents(es, 'breakfast').map((c) => c.entry.name)).toEqual(['Toast', 'Rice']);
    expect(rankRecents(es, 'lunch').map((c) => c.entry.name)).toEqual(['Rice', 'Toast']);
  });
  it('typing keeps only the matching recents', () => {
    const es = [entry({ date: '2026-11-12', name: 'Oat porridge' }), entry({ date: '2026-11-12', name: 'Apple' })];
    expect(rankRecents(es, 'breakfast', 'oat').map((c) => c.entry.name)).toEqual(['Oat porridge']);
    expect(rankRecents(es, 'breakfast', 'zzz')).toEqual([]);
  });
  it('a repeat keeps the amount and kind; an ate-out estimate follows the meal', () => {
    const o = full(eatingOutEntry('lunch', 'L', '2026-11-12', '13:00', 'Ate out'), '2026-11-12');
    const again = entryFromRecent(o, 'dinner', '2026-11-13', '19:00');
    expect(again.source).toBe('eating-out');
    expect(again.meal).toBe('dinner');
    expect(again.eatingOut?.size).toBe('L');
    const f = entry({ date: '2026-11-12', name: 'Oats', grams: 55, unit: 'piece', pieces: 2 });
    const r = entryFromRecent(f, 'breakfast', '2026-11-13', '08:00');
    expect([r.grams, r.pieces, r.unit, r.source, r.date]).toEqual([55, 2, 'piece', 'repeat', '2026-11-13']);
  });
});
