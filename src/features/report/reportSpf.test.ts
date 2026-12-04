import { describe, expect, it, vi } from 'vitest';
import type { TFunction } from 'i18next';
import { defaultInclude, periodRange } from './areas.ts';
vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} });
const { buildReportDoc } = await import('./reportDoc.ts');
type ReportInput = import('./reportDoc.ts').ReportInput;

const t = ((k: string, o?: Record<string, unknown>) => (o && 'defaultValue' in o ? String(o.defaultValue) : k)) as unknown as TFunction;
const base = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '' };
const TODAY = '2026-11-12';

describe('report: sun protection', () => {
  it('names the highest SPF on the skin shelf (layers are not added up)', () => {
    const shelf = [
      { ...base, id: 'a', name: 'Cream', type: 'moisturiser', info: { spf: 15 } },
      { ...base, id: 'b', name: 'Fluid', type: 'spf', info: { spf: 50, spfPlus: true } },
    ];
    const i = { today: TODAY, range: periodRange({ kind: 'm3' }, TODAY), treatments: [], supplements: [], labs: [], readings: [], cycles: [], cycleDays: [], checkups: [], sleep: [], mood: [], screenings: [], body: [], changes: [], food: [], water: [], activity: [], workouts: [], habits: [], vent: [], skinShelf: shelf } as unknown as ReportInput;
    const kv = buildReportDoc(i, defaultInclude(), t, 'en').blocks.filter((b) => b.t === 'kv').flatMap((b) => (b as { rows: string[][] }).rows);
    expect(kv).toContainEqual(['report.d.sunProt', 'SPF 50+']);
  });
});
