import { describe, expect, it } from 'vitest';
import type { Row } from '../dna/view.ts';
import { dnaLines } from './dnaLines.ts';

const row = (o: Partial<Row>): Row => ({ id: 'rs1801133', gene: 'MTHFR', rsids: ['rs1801133'], section: 'nutrition', category: 'x', tier: 'a', evidence: 'strong', magnitude: 2, genotype: 'AG', copies: 1, composite: false, majority: false, hay: '', ...o }) as unknown as Row;

describe('dnaLines', () => {
  it('keeps strong and moderate evidence, plain words only, no genotype, gene or rsID', () => {
    const l = dnaLines([row({}), row({ evidence: 'moderate', copies: 2 })], 'en');
    expect(l).toHaveLength(1); // one line per topic
    const json = JSON.stringify(l);
    expect(json).toContain('Folate use');
    expect(json).not.toMatch(/rs\d+|MTHFR|\bAG\b/);
  });
  it('drops early evidence and "nothing unusual" results', () => {
    expect(dnaLines([row({ evidence: 'preliminary' })], 'en')).toEqual([]);
    expect(dnaLines([row({ copies: 0, genotype: 'GG' })], 'en')).toEqual([]);
  });
  it('speaks Croatian when asked', () => {
    expect(dnaLines([row({})], 'hr')[0].headline).not.toBe(dnaLines([row({})], 'en')[0].headline);
  });
});
