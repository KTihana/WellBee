import { describe, expect, it } from 'vitest';
import type { SkinProduct } from '../db/entities.ts';
import { isoWeekday, parseDate } from '../recurrence.ts';
import { PRODUCT_TYPES, TYPE_INFO, guessType, nightOfType, useOf } from './catalog.ts';
import { defaultUse } from './layering.ts';
import { haveFrom, planNights } from './plan.ts';
import { buildRoutine } from './routine.ts';
import { eligible, forNight } from './suggest.ts';

const prod = (type: SkinProduct['type'], name = type, id = type): SkinProduct => ({ id, name, type, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' } as SkinProduct);

describe('facial scrub: the type', () => {
  it('is a product type with an evening default and the exfoliating (G) night', () => {
    expect(PRODUCT_TYPES).toContain('scrub');
    expect(TYPE_INFO.scrub).toMatchObject({ use: 'pm', night: 'G' });
    expect(nightOfType('scrub')).toBe('G');
    expect(nightOfType('aha')).toBe('G');
    expect(nightOfType('retinoid')).toBe('R');
    expect(nightOfType('moisturiser')).toBeUndefined();
    expect(defaultUse(prod('scrub'))).toBe('pm');
    expect(useOf(prod('scrub'))).toBe('pm');
    expect(eligible(prod('scrub'), 'am')).toBe(false);
    expect(eligible(prod('scrub'), 'pm')).toBe(true);
  });
});

describe('facial scrub: the name picks the type', () => {
  it.each([['Apricot facial scrub', 'scrub'], ['Piling za lice', 'scrub'], ['Enzyme peeling', 'scrub'], ['Sugar SCRUB', 'scrub'], ['Glycolic acid peeling', 'aha'], ['Salicylic exfoliant', 'aha'], ['Exfoliating gel', 'aha'], ['Gentle cleanser', 'cleanser']])('%s -> %s', (name, type) => {
    expect(guessType(name)).toBe(type);
  });
});

describe('facial scrub: scheduling', () => {
  const nightsFor = (products: SkinProduct[]) => planNights({ start: '2026-11-02', days: 28, have: haveFrom(products) }); // 2 Nov 2026 is a Monday
  it('a scrub alone is an exfoliating night once or twice a week, on evenings only', () => {
    const nights = nightsFor([prod('scrub')]);
    expect(haveFrom([prod('scrub')]).G).toBe(true);
    for (let w = 0; w < 4; w++) { const n = nights.slice(w * 7, w * 7 + 7).filter((x) => x.night === 'G').length; expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(2); }
    expect(nights.filter((x) => x.night === 'G').every((x) => [2, 6].includes(isoWeekday(parseDate(x.date))))).toBe(true);
  });
  it('is never on the same evening as a retinoid or azelaic night, nor on the evening next to one', () => {
    const nights = nightsFor([prod('scrub'), prod('retinoid'), prod('azelaic')]);
    expect(new Set(nights.map((n) => n.date)).size).toBe(nights.length); // one night per date
    const active = (n: string) => n === 'R' || n === 'A' || n === 'G';
    for (let i = 1; i < nights.length; i++) expect(active(nights[i].night) && active(nights[i - 1].night)).toBe(false);
  });
  it('the evening routine on a G night has the scrub, other nights do not', () => {
    const products = [prod('cleanser'), prod('scrub'), prod('retinoid'), prod('moisturiser')];
    const types = (night: 'G' | 'R' | 'C') => buildRoutine({ when: 'pm', night, products }).map((s) => s.type);
    expect(types('G')).toContain('scrub');
    expect(types('G')).not.toContain('retinoid');
    expect(types('R')).not.toContain('scrub');
    expect(types('C')).not.toContain('scrub');
    expect(buildRoutine({ when: 'am', night: 'G', products }).map((s) => s.type)).not.toContain('scrub');
  });
  it('with an AHA/BHA in the routine the scrub is not scheduled by itself (never two exfoliants in one evening)', () => {
    const list = [prod('cleanser'), prod('scrub'), prod('aha'), prod('moisturiser')];
    const g = forNight(list, 'G', 'pm').map((p) => p.type);
    expect(g).toContain('aha');
    expect(g).not.toContain('scrub');
    expect(forNight([prod('scrub')], 'G', 'pm').map((p) => p.type)).toEqual(['scrub']);
  });
});
