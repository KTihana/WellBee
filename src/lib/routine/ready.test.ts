import { describe, expect, it } from 'vitest';
import type { SkinProduct } from '../db/entities.ts';
import type { HairProduct } from '../db/hair-entities.ts';
import { everyOf } from '../hair/schedule.ts';
import { missingWash, showHeat } from '../hair/ready.ts';
import { usesHeat } from '../hair/routine.ts';
import { planNights } from '../skin/plan.ts';
import { activeDays, previewSteps, slowStartFor } from '../skin/ready.ts';
import { buildRoutine } from '../skin/routine.ts';
import { basicGone, eligible, effective, savedFrom } from '../skin/suggest.ts';
import { buildRoutine as hairRoutine } from '../hair/routine.ts';
import { sparesOf, swapIn } from './spares.ts';

const P = (type: SkinProduct['type'], name: string = type, extra: Partial<SkinProduct> = {}): SkinProduct => ({ id: `p-${name}`, createdAt: '', updatedAt: '', name, type, ...extra });
const H = (type: HairProduct['type'], name: string = type): HairProduct => ({ id: `h-${name}`, createdAt: '', updatedAt: '', name, type } as HairProduct);
const MON = '2026-11-02';

describe('spares', () => {
  it('lists unused shelf products of a type the routine already has, with the one they would replace', () => {
    const a = P('moisturiser', 'A'), b = P('moisturiser', 'B'), c = P('toner', 'T');
    const s = sparesOf([a, b, c], [a]);
    expect(s.map((x) => [x.product.name, x.replaces?.name])).toEqual([['B', 'A'], ['T', undefined]]); // the toner has no step in the routine: it is added back
    expect(swapIn([P('cleanser'), a], s[0]).map((x) => x.name)).toEqual(['cleanser', 'B']);
    expect(swapIn([a], s[1]).map((x) => x.name)).toEqual(['A', 'T']);
  });
  it('respects the fit filter (spf is not a spare in the evening)', () => {
    const a = P('spf', 'A'), b = P('spf', 'B');
    expect(sparesOf([a, b], [a], () => false)).toEqual([]);
  });
  it('a product left out of the saved routine shows up as a spare of its type', () => {
    const a = P('moisturiser', 'A'), b = P('moisturiser', 'B');
    const list = effective([a, b], 'pm', { ids: [a.id], removed: [b.id] });
    expect(sparesOf([a, b], list).map((x) => x.product.name)).toEqual(['B']);
  });
});

describe('missing basics', () => {
  it('shows plain steps for the missing cleanser, moisturiser and morning SPF', () => {
    const am = previewSteps([P('vitc')], 'am');
    expect(am.map((s) => [s.type, !!s.product])).toEqual([['cleanser', false], ['vitc', true], ['moisturiser', false], ['spf', false]]);
    expect(previewSteps([P('vitc')], 'pm').some((s) => s.type === 'spf')).toBe(false);
  });
  it('matches the plain steps the Today routine builds', () => {
    const steps = buildRoutine({ when: 'am', night: 'C', products: [P('cleanser')] });
    expect(steps.filter((s) => !s.product).map((s) => s.type)).toEqual(['moisturiser', 'spf']);
    expect(previewSteps([P('cleanser')], 'am').filter((s) => !s.product).map((s) => s.type)).toEqual(['moisturiser', 'spf']);
  });
  it('hair: shampoo and conditioner, a mask counts as the conditioner', () => {
    expect(missingWash([])).toEqual(['shampoo', 'conditioner']);
    expect(missingWash([H('shampoo'), H('mask')])).toEqual([]);
    expect(missingWash([H('conditioner')])).toEqual(['shampoo']);
  });
});

describe('heat inference', () => {
  it('heat only when her switch says so, else when a heat protectant is on the shelf', () => {
    expect(showHeat(usesHeat(undefined, [H('shampoo')]))).toBe(false);
    expect(showHeat(usesHeat(undefined, [H('heat')]))).toBe(true);
    expect(showHeat(usesHeat({ heat: false }, [H('heat')]))).toBe(false);
    expect(showHeat(usesHeat({ heat: true }, []))).toBe(true);
  });
});

describe('type to frequency', () => {
  it('sensitive skin starts slowly: one retinoid night a week', () => {
    const have = { R: true, A: false, G: false };
    const nights = (slow: boolean) => planNights({ start: MON, days: 7, have, slowStart: slow }).filter((n) => n.night === 'R').length;
    expect(slowStartFor(false, 'sensitive')).toBe(true);
    expect(slowStartFor(false, 'oily')).toBe(false);
    expect(slowStartFor(true, undefined)).toBe(true);
    expect(nights(slowStartFor(false, 'oily'))).toBe(2);
    expect(nights(slowStartFor(false, 'sensitive'))).toBe(1);
  });
  it('the active days come from the plan (Tue and Sat for one retinoid)', () => {
    const plan = planNights({ start: MON, days: 7, have: { R: true, A: false, G: false } });
    expect(activeDays(plan, 'retinoid')).toEqual([2, 6]);
    expect(activeDays(plan, 'moisturiser')).toEqual([]);
  });
  it('hair type sets the wash rhythm', () => {
    expect(everyOf({ hairType: 'straight' })).toBe(2);
    expect(everyOf({ hairType: 'coily' })).toBe(7);
    expect(everyOf({})).toBe(3);
  });
});

describe('removed steps stay removed', () => {
  const cl = P('cleanser'), mo = P('moisturiser'), spf = P('spf');
  const gone = (type: string) => ({ ids: [cl.id, mo.id], removed: [`basic:${type}`] });
  it('a removed basic is not re-added by the builder and does not come back as Missing', () => {
    expect(basicGone('spf', gone('spf'), [cl, mo])).toBe(true);
    expect(basicGone('spf', undefined, [cl, mo])).toBe(false);
    const saved = gone('spf');
    for (let i = 0; i < 2; i++) { // a rebuild (again) keeps it out
      const steps = buildRoutine({ when: 'am', night: 'C', products: [cl, mo], saved });
      expect(steps.some((s) => s.type === 'spf')).toBe(false);
      expect(previewSteps(effective([cl, mo], 'am', saved), 'am', (t) => basicGone(t, saved, [cl, mo])).some((s) => s.type === 'spf')).toBe(false);
    }
    expect(buildRoutine({ when: 'am', night: 'C', products: [cl, mo], saved: { ids: [cl.id, mo.id], removed: [] } }).some((s) => s.type === 'spf' && !s.product)).toBe(true); // not removed: still Missing
  });
  it('the removal survives saving the routine again (savedFrom keeps the marker)', () => {
    const saved = savedFrom([cl, mo], gone('spf'), [cl, mo], 'am');
    expect(saved.removed).toContain('basic:spf');
  });
  it('a removed product counts as a removed basic, and is a spare to add back', () => {
    const saved = savedFrom([cl, mo], undefined, [cl, mo, spf], 'am');
    expect(saved.removed).toEqual([spf.id]);
    expect(basicGone('spf', saved, [cl, mo, spf])).toBe(true);
    expect(buildRoutine({ when: 'am', night: 'C', products: [cl, mo, spf], saved }).some((s) => s.type === 'spf')).toBe(false);
    expect(sparesOf([cl, mo, spf], [cl, mo], (p) => eligible(p, 'am')).map((x) => x.product.name)).toEqual(['spf']);
  });
  it('hair: a removed shampoo or conditioner is not re-added', () => {
    const saved = { ids: [], removed: ['basic:shampoo', 'basic:conditioner'] };
    const steps = hairRoutine({ kind: 'wash', mask: false, oil: false, products: [], heat: false, saved: { wash: saved } });
    expect(steps.map((s) => s.key)).toEqual([]);
    expect(hairRoutine({ kind: 'wash', mask: false, oil: false, products: [], heat: false }).map((s) => s.key)).toEqual(['shampoo', 'conditioner']);
  });
  it('hair: the built-in light day steps (scalp massage, protective style) can be taken out and stay out', () => {
    const base = { kind: 'light' as const, mask: false, oil: false, products: [], heat: false };
    expect(hairRoutine(base).map((s) => s.key)).toEqual(['massage', 'protect']);
    const saved = { light: { ids: [], removed: ['basic:massage', 'basic:protect'] } };
    expect(hairRoutine({ ...base, saved }).map((s) => s.key)).toEqual([]);
    expect(hairRoutine({ kind: 'wash', mask: false, oil: false, products: [], heat: true, saved: { wash: { ids: [], removed: ['basic:heatTool'] } } }).some((s) => s.key === 'heatTool')).toBe(false);
  });
});
