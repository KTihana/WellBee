import { describe, expect, it } from 'vitest';
import type { HairLogEntry } from '../db/hair-entities.ts';
import guide from './scalp-microneedling-guide.json';
import { minoxidilWaits, nextScalp, scalpPausedThrough, scalpSessionsOf, scalpWeeksOf, SCALP_DEPTHS } from './scalpNeedling.ts';

const rec = (o: Partial<HairLogEntry>) => ({ id: 'x', kind: 'needling', createdAt: '', updatedAt: '', ...o }) as HairLogEntry;

describe('scalp microneedling', () => {
  it('reads only needling records, newest first, in the shared session shape', () => {
    const list = scalpSessionsOf([rec({ id: 'a', date: '2026-11-01', depth: 1.5 }), rec({ id: 'b', date: '2026-11-08', depth: 0.6, setting: 'clinic', weeks: 3 }), rec({ id: 'c', kind: 'scalp', date: '2026-11-09' }), rec({ id: 'd', date: '2026-11-10', deletedAt: '2026-11-11' })]);
    expect(list.map((s) => s.id)).toEqual(['b', 'a']);
    expect(list[0]).toMatchObject({ kind: 'microneedling', depth: 0.6, setting: 'clinic', weeks: 3 });
  });
  it('the gap defaults to 2 weeks (Faghihi 2021: every 2 weeks) and is hers when set', () => {
    const [s] = scalpSessionsOf([rec({ date: '2026-11-01' })]);
    expect(scalpWeeksOf(s)).toBe(2);
    expect(nextScalp([s])?.due).toBe('2026-11-15');
    const [h] = scalpSessionsOf([rec({ date: '2026-11-01', weeks: 1 })]);
    expect(nextScalp([h])?.due).toBe('2026-11-08');
    expect(nextScalp([])).toBeNull();
  });
  it('minoxidil waits on the session day only and restarts 24 hours later (Dhurat 2013)', () => {
    const list = scalpSessionsOf([rec({ date: '2026-11-08' })]);
    expect(scalpPausedThrough(list[0])).toBe('2026-11-08');
    expect(minoxidilWaits(list, '2026-11-07')).toBe(false);
    expect(minoxidilWaits(list, '2026-11-08')).toBe(true);
    expect(minoxidilWaits(list, '2026-11-09')).toBe(false);
  });
  it('every depth row of the guide has a source and both languages; the session depths all sit in a row', () => {
    for (const d of guide.depths) {
      expect(d.source.url).toMatch(/^https:\/\//);
      expect(d.cite).toBeTruthy();
      expect(d.why.en && d.why.hr && d.interval.en && d.interval.hr).toBeTruthy();
    }
    for (const e of guide.evidence) expect(e.source.url).toMatch(/^https:\/\//);
    const rows = guide.depths.map((d) => (d.range.match(/\d+(?:\.\d+)?/g) ?? []).map(Number));
    for (const mm of SCALP_DEPTHS) expect(rows.some(([lo, hi]) => mm >= lo && mm <= (hi ?? lo))).toBe(true);
  });
});
