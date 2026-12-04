import { describe, expect, it, vi } from 'vitest';
import { addDays } from './recurrence.ts';
import type { Tick } from './teeth.ts';

vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} }); // i18n touches `document` at import
const { default: i18n } = await import('../i18n');
await import('../features/teeth/strings.ts');
const { teethForReport } = await import('./teeth.ts');
const { teethSections, teethSummary } = await import('./teethReport.ts');

const T = '2026-11-13';
const tick = (i: number, step: Tick['step'], slot: Tick['slot'], bleeding?: Tick['bleeding']): Tick => ({ date: addDays(T, -i), at: `${addDays(T, -i)}T20:00:00Z`, step, slot, bleeding });
const days = (f: (i: number) => Tick[]) => Array.from({ length: 28 }, (_, i) => f(i)).flat();

describe('doctor report: Teeth and gums', () => {
  it('summarises adherence, bleeding per cleaning type and the dentist, in both languages', () => {
    const ticks = days((i) => [tick(i, 'brush', 'am', 'none'), tick(i, 'brush', 'pm', 'none'), tick(i, 'interdental', 'pm', i % 2 ? 'little' : 'none')]);
    const rep = teethForReport({ from: addDays(T, -27), to: T }, { ticks, checks: [{ date: T, chips: ['tender'] }], visits: [{ date: '2026-09-01', nextDue: '2027-03-01' }] });
    for (const lang of ['en', 'hr'] as const) {
      const blocks = teethSections(rep, i18n.getFixedT(lang) as never, lang);
      const txt = JSON.stringify(blocks);
      expect(txt).toContain(lang === 'hr' ? 'Između zubi' : 'Between the teeth');
      expect(blocks.some((b) => b.t === 'table')).toBe(true);
      expect(blocks.some((b) => b.t === 'kv' && b.rows.length === 2)).toBe(true); // last and next visit
    }
    const table = teethSections(rep, i18n.getFixedT('en') as never, 'en').find((b) => b.t === 'table');
    expect(JSON.stringify(table)).toContain('"14"'); // 14 of 28 interdental answers with bleeding
  });
  it('is empty without data and the page-1 line shows only when bleeding persists', () => {
    const none = teethForReport({ from: addDays(T, -27), to: T }, { ticks: [], checks: [], visits: [] });
    expect(teethSections(none, i18n.getFixedT('en') as never, 'en')).toEqual([]);
    const t = i18n.getFixedT('en') as never;
    expect(teethSummary(none, { teeth: true }, t)).toEqual([]);
    const persistent = teethForReport({ from: addDays(T, -27), to: T }, { ticks: days((i) => [tick(i, 'interdental', 'pm', 'little')]), checks: [], visits: [] });
    expect(teethSummary(persistent, { teeth: true }, t).length).toBe(1);
    expect(teethSummary(persistent, { teeth: false }, t)).toEqual([]);
  });
});
