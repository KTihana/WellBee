import { describe, expect, it } from 'vitest';
import type { FoodLogEntry, WaterEntry } from './db/entities.ts';
import type { HealthEntry } from './db/health-entities.ts';
import { alongside } from './gut.ts';

const meta = { createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' };
const stool = (date: string, i = 0): HealthEntry => ({ id: `s${date}${i}`, ...meta, kind: 'stool', date, time: '08:00' });
const food = (date: string, fibre: number | null): FoodLogEntry => ({ id: `f${date}${fibre}`, ...meta, date, meal: 'lunch', name: 'x', grams: 100, nutrients: { fibre }, kcal: 1, source: 'manual' } as FoodLogEntry);
const water = (date: string, ml: number): WaterEntry => ({ id: `w${date}${ml}`, ...meta, date, time: '10:00', ml }) as WaterEntry;

describe('gut alongside', () => {
  it('weeks with bowel data only, fibre and water averaged over the days that have a log, null (never zero) without', () => {
    // 2026-11-13 is a Friday: weeks start Mon 2 Nov and Mon 9 Nov
    const h = [stool('2026-11-02'), stool('2026-11-03'), stool('2026-11-03', 1), stool('2026-11-10')];
    const rows = alongside(h, [food('2026-11-02', 10), food('2026-11-02', 6), food('2026-11-03', 20), food('2026-11-10', null)], [water('2026-11-02', 1000), water('2026-11-02', 500)], '2026-11-13', 3);
    expect(rows.map((r) => r.start)).toEqual(['2026-11-02', '2026-11-09']);
    expect(rows[0]).toEqual({ start: '2026-11-02', bowel: 1.5, fibreG: 18, waterMl: 1500 });
    expect(rows[1]).toEqual({ start: '2026-11-09', bowel: 1, fibreG: null, waterMl: null });
  });
});
