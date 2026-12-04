import { describe, expect, it } from 'vitest';
import { formatStartWhen, isExact, sortKey, sortKeyClamped, startPatch, startText, startWhenOf, validStartWhen, yearsSince, type StartWhen } from './approxDate.ts';

const TODAY = '2026-11-13';
describe('formatStartWhen', () => {
  const cases: [StartWhen, string, string][] = [
    [{ kind: 'date', date: '2026-08-05' }, '5. 8. 2026.', '5 Aug 2026'],
    [{ kind: 'month', y: 2024, m: 8 }, 'kolovoz 2024.', 'Aug 2024'],
    [{ kind: 'year', y: 2021 }, '2021.', '2021'],
    [{ kind: 'ago', years: 3 }, 'prije oko 3 godine', 'about 3 years ago'],
    [{ kind: 'long' }, 'godinama', 'for years'],
  ];
  it.each(cases)('%j', (s, hr, en) => { expect(formatStartWhen(s, 'hr')).toBe(hr); expect(formatStartWhen(s, 'en')).toBe(en); });
  it('Croatian counted years', () => {
    const f = (n: number) => formatStartWhen({ kind: 'ago', years: n }, 'hr');
    expect([1, 2, 4, 5, 11, 12, 21, 22, 25].map(f)).toEqual(['prije oko 1 godinu', 'prije oko 2 godine', 'prije oko 4 godine', 'prije oko 5 godina', 'prije oko 11 godina', 'prije oko 12 godina', 'prije oko 21 godinu', 'prije oko 22 godine', 'prije oko 25 godina']);
    expect(formatStartWhen({ kind: 'ago', years: 1 }, 'en')).toBe('about 1 year ago');
  });
});
describe('sortKey', () => {
  it('places each kind on the timeline', () => {
    expect(sortKey({ kind: 'date', date: '2026-08-05' }, TODAY)).toBe('2026-08-05');
    expect(sortKey({ kind: 'month', y: 2024, m: 8 }, TODAY)).toBe('2024-08-15');
    expect(sortKey({ kind: 'year', y: 2021 }, TODAY)).toBe('2021-07-01');
    expect(sortKey({ kind: 'ago', years: 3 }, TODAY)).toBe('2023-11-13');
    expect(sortKey({ kind: 'long' }, TODAY)).toBe('2016-11-13');
    expect(sortKey({ kind: 'ago', years: 4 }, '2028-02-29')).toBe('2024-02-29');
    expect(sortKey({ kind: 'ago', years: 1 }, '2028-02-29')).toBe('2027-02-28');
  });
  it('orders approximate starts sensibly', () => {
    const list: StartWhen[] = [{ kind: 'date', date: '2026-08-05' }, { kind: 'long' }, { kind: 'year', y: 2021 }, { kind: 'month', y: 2024, m: 8 }, { kind: 'ago', years: 3 }];
    expect(list.sort((a, b) => sortKey(a, TODAY).localeCompare(sortKey(b, TODAY)))).toEqual([{ kind: 'long' }, { kind: 'year', y: 2021 }, { kind: 'ago', years: 3 }, { kind: 'month', y: 2024, m: 8 }, { kind: 'date', date: '2026-08-05' }]);
  });
  it('never lies about the future', () => { expect(sortKeyClamped({ kind: 'year', y: 2026 }, '2026-03-01')).toBe('2026-03-01'); });
});
describe('compatibility with the old exact day', () => {
  it('an old record with only a date keeps working, the new field wins when present', () => {
    expect(startWhenOf('2024-05-02', undefined)).toEqual({ kind: 'date', date: '2024-05-02' });
    expect(startWhenOf('2016-11-13', { kind: 'long' })).toEqual({ kind: 'long' });
    expect(startWhenOf(undefined, undefined)).toBeUndefined();
    expect(startWhenOf('not a date', undefined)).toBeUndefined();
    expect(startWhenOf('2024-05-02', { kind: 'year', y: 1800 })).toEqual({ kind: 'date', date: '2024-05-02' });
    expect(startText('2024-05-02', undefined, 'hr')).toBe('2. 5. 2024.');
    expect(startText(undefined, undefined, 'hr')).toBe('');
  });
  it('startPatch: an exact day is just the old field; anything else also stores the expression', () => {
    expect(startPatch({ kind: 'date', date: '2026-08-05' }, TODAY)).toEqual({ exact: '2026-08-05', startWhen: undefined });
    expect(startPatch({ kind: 'year', y: 2021 }, TODAY)).toEqual({ exact: '2021-07-01', startWhen: { kind: 'year', y: 2021 } });
    expect(startPatch({ kind: 'long' }, TODAY).exact).toBe('2016-11-13');
    expect(startPatch(undefined)).toEqual({ exact: undefined, startWhen: undefined });
    expect(isExact({ kind: 'long' })).toBe(false);
  });
  it('validates stored values and counts years', () => {
    expect(validStartWhen({ kind: 'ago', years: 0 })).toBe(false); expect(validStartWhen({ kind: 'month', y: 2020, m: 13 })).toBe(false); expect(validStartWhen({ kind: 'long' })).toBe(true); expect(validStartWhen(null)).toBe(false);
    expect(yearsSince({ kind: 'ago', years: 3 }, TODAY)).toBe(3);
  });
});
