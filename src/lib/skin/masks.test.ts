import { describe, expect, it } from 'vitest';
import type { SkinLogEntry, SkinProduct } from '../db/entities.ts';
import { buildRoutine } from './routine.ts';
import { effective, suggest } from './suggest.ts';
import { forNight } from './suggest.ts';
import { guessType } from './catalog.ts';
import { haveFrom, planNights } from './plan.ts';
import { isSingleUse, usesLeft, daysSince, isTreatMask, maskUsesOf, packAfterUse, treatNudge, withoutMasks } from './masks.ts';
import { gaps } from './recommend.ts';

const P = (type: SkinProduct['type'], name: string, extra: Partial<SkinProduct> = {}): SkinProduct => ({ id: `p-${name}`, createdAt: '2026-01-01', updatedAt: '', name, type, ...extra });
const mask = P('mask', 'Hydro Hyaluron sheet mask', { packLeft: 3 });
const oldMask = P('other', 'Aloe Vera sheet mask');
const shelf = [P('cleanser', 'Cleanser'), P('moisturiser', 'Moisturiser'), P('spf', 'SPF 50'), P('retinoid', 'Retinol'), mask, oldMask];
const ns = (list: readonly (SkinProduct | undefined)[]) => list.map((p) => p?.name);

describe('what is a face mask', () => {
  it('type mask, or an older "other" product whose name says mask; never hair, body or lips', () => {
    expect(isTreatMask(mask)).toBe(true);
    expect(isTreatMask(oldMask)).toBe(true);
    expect(isTreatMask(P('other', 'Vital Anti-Falten Pflegemaske'))).toBe(true);
    expect(isTreatMask(P('other', 'Hair mask'))).toBe(false);
    expect(isTreatMask(P('moisturiser', 'Moisturiser'))).toBe(false);
    expect(isTreatMask(P('mask', 'Body mask', { area: 'body' }))).toBe(false);
    expect(isTreatMask(P('other', 'Mascara'))).toBe(false);
    expect(withoutMasks(shelf).map((p) => p.name)).toEqual(['Cleanser', 'Moisturiser', 'SPF 50', 'Retinol']);
  });
  it('the name guess finds masks but not mascara', () => {
    expect(guessType('CV Cadea Vera sheet mask')).toBe('mask');
    expect(guessType('Maska za lice s glinom')).toBe('mask');
    expect(guessType('Lash mascara')).toBe('makeup');
  });
});

describe('masks are never part of the routine', () => {
  it('the suggested routine, morning and evening, leaves them out', () => {
    for (const w of ['am', 'pm'] as const) expect(ns(suggest(shelf, w))).not.toContain(mask.name);
    expect(suggest(shelf, 'pm').some(isTreatMask)).toBe(false);
  });
  it('a mask that was in her saved routine is dropped, and still on the shelf', () => {
    const saved = { ids: [mask.id, 'p-Cleanser', oldMask.id], removed: [] };
    const list = effective(shelf, 'pm', saved);
    expect(list.some(isTreatMask)).toBe(false);
    expect(list.map((p) => p.name)).toContain('Cleanser');
    expect(shelf.some(isTreatMask)).toBe(true); // nothing deleted
  });
  it('the built steps (every night) have no mask, even a forced one in the saved ids', () => {
    for (const night of ['R', 'A', 'G', 'C'] as const) for (const when of ['am', 'pm'] as const) {
      const steps = buildRoutine({ when, night, products: shelf, saved: { ids: [mask.id, 'p-Cleanser'], removed: [] } });
      expect(steps.some((s) => s.product && isTreatMask(s.product))).toBe(false);
      expect(forNight(effective(shelf, when), night, when).some(isTreatMask)).toBe(false);
    }
  });
  it('the Plan nights are the same with or without masks on the shelf', () => {
    const base = { start: '2026-11-16', days: 14, pregnancy: 'off' as const, slowStart: false, slowKinds: {}, swaps: {}, custom: {}, pause: () => false, gentle: () => false };
    const a = planNights({ ...base, have: haveFrom(withoutMasks(shelf)) });
    const b = planNights({ ...base, have: haveFrom(shelf.filter((p) => !isTreatMask(p))) });
    expect(a).toEqual(b);
  });
  it('a mask is no gap-filler: it does not count as a cleanser, moisturiser or SPF', () => {
    const only = [mask, oldMask];
    const ids = gaps({ products: only }).map((g) => g.id);
    expect(ids).toEqual(expect.arrayContaining(['noSpf', 'noCleanser', 'noMoisturiser']));
  });
});

describe('uses of a mask', () => {
  const E = (id: string, date: string, maskId: string, counted = false, extra: Partial<SkinLogEntry> = {}): SkinLogEntry => ({ id, kind: 'mask', date, maskId, maskCounted: counted, createdAt: `${date}T20:00:00Z`, updatedAt: '', ...extra }) as SkinLogEntry;
  it('lists the uses newest first and skips removed ones and other kinds', () => {
    const items = [E('a', '2026-11-01', 'm1'), E('b', '2026-11-10', 'm2', true), E('c', '2026-11-05', 'm1', false, { deletedAt: '2026-11-06' }), { id: 'x', kind: 'check', date: '2026-11-12' } as SkinLogEntry];
    expect(maskUsesOf(items).map((u) => u.id)).toEqual(['b', 'a']);
  });
  it('days since, and the treat line after two weeks only', () => {
    expect(daysSince('2026-11-10', '2026-11-13')).toBe(3);
    const uses = maskUsesOf([E('a', '2026-11-10', 'm1')]);
    expect(treatNudge(uses, [mask], '2026-11-13')).toBe(false);
    expect(treatNudge(uses, [mask], '2026-11-24')).toBe(true);
    expect(treatNudge([], [mask], '2026-11-24')).toBe(true);
    expect(treatNudge([], [], '2026-11-24')).toBe(false); // no mask on the shelf: no nudge
  });
  it('a counted pack goes down by one and stops at zero; an uncounted pack stays uncounted', () => {
    expect(packAfterUse(3)).toBe(2); expect(packAfterUse(0)).toBe(0); expect(packAfterUse(undefined)).toBeUndefined();
  });
});

describe('single use', () => {
  it('her switch wins, then a count, then a sheet name; a tube is not', () => {
    expect(isSingleUse({ name: 'Hydro sheet mask' })).toBe(true);
    expect(isSingleUse({ name: 'Tuchmaske Reis' })).toBe(true);
    expect(isSingleUse({ name: 'Bevola Pflegemaske' })).toBe(false);
    expect(isSingleUse({ name: 'Bevola Pflegemaske', packLeft: 2 })).toBe(true);
    expect(isSingleUse({ name: 'Hydro sheet mask', singleUse: false })).toBe(false);
  });
  it('counts the uses left', () => {
    expect(usesLeft({ name: 'x sheet mask', packLeft: 3 })).toBe(3);
    expect(usesLeft({ name: 'x sheet mask' })).toBe(1);
    expect(usesLeft({ name: 'Cream mask' })).toBeUndefined();
  });
});
