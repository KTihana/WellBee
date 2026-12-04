import { beforeAll, describe, expect, it, vi } from 'vitest';
import { buildIndex, searchIndex } from './engine.ts';
import { fold } from './fold.ts';

let foodEntries: typeof import('./providers.ts').foodEntries, dnaEntries: typeof import('./providers.ts').dnaEntries;
let loadMarkerDb: typeof import('../../features/dna/useDnaSource.ts').loadMarkerDb, hiddenMarkerIds: typeof import('../../features/dna/view.ts').hiddenMarkerIds;
beforeAll(async () => {
  vi.stubGlobal('document', { documentElement: {} }); // i18n touches <html lang>; node has no DOM
  ({ foodEntries, dnaEntries } = await import('./providers.ts'));
  ({ loadMarkerDb } = await import('../../features/dna/useDnaSource.ts'));
  ({ hiddenMarkerIds } = await import('../../features/dna/view.ts'));
});

describe('search', () => {
  it('folds Croatian diacritics', () => {
    expect(fold('Čaj ŠĆŽ đak')).toBe('caj scz dak');
  });
  it('finds with and without diacritics, by prefix, in both languages', async () => {
    const idx = buildIndex(await foodEntries('en'));
    const titles = (q: string) => searchIndex(idx, q, 10).map((h) => h.entry.title);
    expect(titles('zob')).toContain('Rolled oats');       // HR query, EN UI
    expect(titles('oat')).toContain('Rolled oats');
    expect(fold(titles('jabuke')[0] ?? '')).toContain('apple');
    expect(titles('rolled oa')).toContain('Rolled oats'); // every token must match
    expect(titles('zzzzqq')).toEqual([]);
  });
  it('DNA: finds by gene, rsID and plain words, and never returns hidden markers', async () => {
    const entries = await dnaEntries();
    const idx = buildIndex(entries);
    expect(searchIndex(idx, 'mthfr').length).toBeGreaterThan(0);
    expect(searchIndex(idx, 'rs1801133').map((h) => h.entry.id)).toContain('dna:rs1801133');
    expect(searchIndex(idx, 'folate').length).toBeGreaterThan(0);
    const db = await loadMarkerDb();
    const hidden = hiddenMarkerIds(db);
    expect(hidden.size).toBeGreaterThan(0);
    for (const e of entries) expect(hidden.has(e.id.replace('dna:', ''))).toBe(false);
    expect(searchIndex(idx, 'cyp2d6')).toEqual([]);          // never callable on arrays
    expect(entries.some((e) => e.id.includes('GSTM1_null'))).toBe(false);
  });
});
