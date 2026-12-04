import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import genes from '../../data/dna/genes.json';
import mechanisms from '../../data/dna/mechanisms.json';
import { geneExplainer, geneSourceUrl, mechanismFor, NO_MECHANISM } from './explain.ts';

interface M { id: string; gene: string; tier: string; hidden?: boolean; sources?: { label: string; url?: string | null }[] }
const MARKERS = (markersJson as unknown as { markers: M[] }).markers;
const SHOWN = MARKERS.filter((m) => !m.hidden);

describe('gene explainers and mechanisms', () => {
  it('every gene shown anywhere has a plain explainer in EN and HR', () => {
    const missing = [...new Set(SHOWN.map((m) => m.gene))].filter((g) => !geneExplainer(g, 'en')?.trim() || !geneExplainer(g, 'hr')?.trim());
    expect(missing).toEqual([]);
  });
  it('explainers are one short line, Croatian differs from English, and there is no explainer for a gene no marker has', () => {
    const shown = new Set(MARKERS.map((m) => m.gene)); // hidden component markers can still stand behind a recommendation's Why?
    for (const [g, t] of Object.entries(genes as Record<string, { en: string; hr: string }>)) {
      expect(t.en.length, g).toBeLessThan(260);
      expect(t.hr, g).not.toBe(t.en);
      expect(shown.has(g), g).toBe(true);
    }
  });
  it('every authored mechanism belongs to a real marker and has EN + HR', () => {
    const ids = new Set(MARKERS.map((m) => m.id));
    for (const [id, t] of Object.entries(mechanisms as Record<string, { en: string; hr: string }>)) { expect(ids.has(id), id).toBe(true); expect(t.en && t.hr, id).toBeTruthy(); }
  });
  it('authored mechanism wins; GWAS-found markers get the honest default; clinical ones get nothing invented', () => {
    expect(mechanismFor({ id: 'rs762551' }, 'en')).toMatch(/caffeine stays in your body longer/);
    const gwas = SHOWN.find((m) => m.tier === 'trait' && m.sources?.some((s) => /GWAS Catalog/.test(s.label)) && !(mechanisms as Record<string, unknown>)[m.id])!;
    expect(mechanismFor(gwas, 'en')).toBe(NO_MECHANISM.en);
    expect(mechanismFor(gwas, 'hr')).toBe(NO_MECHANISM.hr);
    expect(mechanismFor({ id: 'rsX', tier: 'clinical', sources: [{ label: 'ClinVar' }] }, 'en')).toBeUndefined();
  });
  it('links to NCBI Gene by the first symbol', () => {
    expect(geneSourceUrl('MCM6/LCT')).toContain('term=MCM6%5Bsym%5D');
    expect(geneSourceUrl('9p21 (CDKN2B-AS1)')).toContain('CDKN2B-AS1');
  });
});
