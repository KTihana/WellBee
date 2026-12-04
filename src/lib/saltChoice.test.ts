import { describe, expect, it } from 'vitest';
import { saltChoice, saltPatch } from './saltChoice.ts';
import { supplementRecs } from './supplements/recommend.ts';

const base = { today: '2026-07-01', diet: 'omnivore' as const, menstruates: false, pregnancy: 'off' as const, labs: [], stack: [], listed: [], peptides: false };
const iodine = (p: Parameters<typeof saltChoice>[0]) => supplementRecs({ ...base, saltNotIodised: p.saltNotIodised }).some((r) => r.id === 'iodine');

describe('salt at home', () => {
  it('defaults to iodised, round-trips the three choices', () => {
    expect(saltChoice({})).toBe('yes');
    for (const c of ['yes', 'no', 'unsure'] as const) expect(saltChoice(saltPatch(c))).toBe(c);
  });
  it('only "Not iodised" feeds the iodine suggestion; "Not sure" counts as iodised', () => {
    expect(iodine(saltPatch('no'))).toBe(true);
    expect(iodine(saltPatch('yes'))).toBe(false);
    expect(iodine(saltPatch('unsure'))).toBe(false);
    expect(iodine({})).toBe(false);
  });
});
