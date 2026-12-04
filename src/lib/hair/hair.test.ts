import { describe, expect, it } from 'vitest';
import type { HairProduct, HairProductType } from '../db/hair-entities.ts';
import { guessHairType } from './catalog.ts';
import { buildRoutine, heatWarning, maskIsConditioner, usesHeat } from './routine.ts';
import { everyOf, planDays, weeklyEvery } from './schedule.ts';
import { effective, savedFrom, suggest } from './suggest.ts';

const p = (id: string, type: HairProductType): HairProduct => ({ id, name: id, type, createdAt: '', updatedAt: '' });
const shelf = [p('sty', 'styling'), p('leave', 'leaveIn'), p('mask', 'mask'), p('cond', 'conditioner'), p('shamp', 'shampoo'), p('heat', 'heat'), p('oil', 'oil'), p('dry', 'dry'), p('scalp', 'scalp')];
const have = { mask: true, oil: true, light: true };

describe('guessHairType', () => {
  it('guesses from the name', () => {
    expect(guessHairType('Argan oil')).toBe('oil');
    expect(guessHairType('Moisture shampoo')).toBe('shampoo');
    expect(guessHairType('Hydra conditioner')).toBe('conditioner');
    expect(guessHairType('Dry shampoo')).toBe('dry');
    expect(guessHairType('Repair mask')).toBe('mask');
    expect(guessHairType('Heat protect spray')).toBe('heat');
    expect(guessHairType('Leave-in cream')).toBe('leaveIn');
    expect(guessHairType('Maska za kosu')).toBe('mask');
  });
});

describe('suggest / effective', () => {
  it('orders wash products and leaves dry shampoo out', () => {
    expect(suggest(shelf, 'wash').map((x) => x.id)).toEqual(['oil', 'shamp', 'mask', 'cond', 'leave', 'scalp', 'heat', 'sty']);
    expect(suggest(shelf, 'light').map((x) => x.id)).toEqual(['scalp', 'leave', 'dry']);
  });
  it('keeps her order, slots new products in, never re-adds a removed one', () => {
    const list = suggest(shelf, 'wash').filter((x) => x.id !== 'sty').reverse();
    const saved = savedFrom(list, null, shelf, 'wash');
    expect(saved.removed).toEqual(['sty']);
    const more = [...shelf, p('shamp2', 'shampoo')];
    const eff = effective(more, 'wash', saved).map((x) => x.id);
    expect(eff.filter((x) => x !== 'shamp2')).toEqual(list.map((x) => x.id));
    expect(eff).not.toContain('sty');
    expect(eff).toContain('shamp2');
  });
});

describe('planDays', () => {
  it('washes every N days from the anchor', () => {
    const d = planDays({ start: '2026-11-10', days: 8, anchor: '2026-11-10', every: 3, have });
    expect(d.map((x) => x.kind)).toEqual(['wash', 'light', 'light', 'wash', 'light', 'light', 'wash', 'light']);
  });
  it('works before the anchor too', () => {
    const d = planDays({ start: '2026-11-07', days: 4, anchor: '2026-11-10', every: 3, have });
    expect(d.map((x) => x.kind)).toEqual(['wash', 'light', 'light', 'wash']);
  });
  it('spaces the mask and the oil about weekly and on different washes', () => {
    expect(weeklyEvery(3)).toBe(2);
    const d = planDays({ start: '2026-11-10', days: 42, anchor: '2026-11-10', every: 3, have }).filter((x) => x.kind === 'wash');
    expect(d.map((x) => x.mask)).toEqual(d.map((_, i) => i % 2 === 0));
    expect(d.map((x) => x.oil)).toEqual(d.map((_, i) => i % 2 === 1));
    expect(d.some((x) => x.mask && x.oil)).toBe(false);
  });
  it('shows no mask, oil or light care the shelf cannot back', () => {
    const d = planDays({ start: '2026-11-10', days: 6, anchor: '2026-11-10', every: 3, have: { mask: false, oil: false, light: false } });
    expect(d.map((x) => x.kind)).toEqual(['wash', 'rest', 'rest', 'wash', 'rest', 'rest']);
    expect(d.every((x) => !x.mask && !x.oil)).toBe(true);
  });
  it('everyOf: her choice, else the hair type, else 3, clamped', () => {
    expect(everyOf(undefined)).toBe(3);
    expect(everyOf({ hairType: 'coily' })).toBe(7);
    expect(everyOf({ hairType: 'coily', every: 5 })).toBe(5);
    expect(everyOf({ every: 99 })).toBe(14);
  });
});

describe('buildRoutine', () => {
  const base = { products: shelf, heat: true } as const;
  const keys = (o: Parameters<typeof buildRoutine>[0]) => buildRoutine(o).map((s) => s.key);
  it('plain wash day: oil and mask stay out, heat steps in', () => {
    expect(keys({ ...base, kind: 'wash', mask: false, oil: false })).toEqual(['shampoo', 'conditioner', 'leaveIn', 'scalp', 'heat', 'heatTool', 'styling']);
  });
  it('mask day: the mask replaces the conditioner; oil day starts with the oil and a wait', () => {
    const s = buildRoutine({ ...base, kind: 'wash', mask: true, oil: true });
    expect(s.map((x) => x.key)).toEqual(['oil', 'shampoo', 'mask', 'leaveIn', 'scalp', 'heat', 'heatTool', 'styling']);
    expect(s[0].waitSec).toBe(600);
    expect(s[2].waitSec).toBe(300);
  });
  it('empty shelf: plain shampoo and conditioner steps', () => {
    expect(keys({ products: [], heat: false, kind: 'wash', mask: false, oil: false })).toEqual(['shampoo', 'conditioner']);
  });
  it('light and rest days', () => {
    expect(keys({ ...base, kind: 'light', mask: false, oil: false })).toEqual(['massage', 'scalp', 'leaveIn', 'dry', 'protect']);
    expect(keys({ products: [], heat: false, kind: 'rest', mask: false, oil: false })).toEqual(['massage']);
  });
  it('Lazy version is two steps', () => {
    expect(keys({ ...base, kind: 'wash', mask: true, oil: false, lazy: true })).toEqual(['shampoo', 'mask']);
    expect(keys({ ...base, kind: 'light', mask: false, oil: false, lazy: true })).toEqual(['massage', 'scalp']);
  });
  it('skipped products are left out; heat off drops the protectant', () => {
    expect(keys({ ...base, kind: 'wash', mask: false, oil: false, skipped: new Set(['leave']) })).not.toContain('leaveIn');
    expect(keys({ ...base, heat: false, kind: 'wash', mask: false, oil: false })).not.toContain('heat');
  });
  it('heat note: only with heat tools on and no protectant', () => {
    expect(heatWarning(true, [p('a', 'shampoo')])).toBe(true);
    expect(heatWarning(true, [p('h', 'heat')])).toBe(false);
    expect(usesHeat(undefined, [p('h', 'heat')])).toBe(true);
    expect(usesHeat({ heat: false }, [p('h', 'heat')])).toBe(false);
    expect(heatWarning(usesHeat(undefined, []), [])).toBe(false);
  });

  it('a hair mask with no conditioner on the shelf is the conditioning step of every wash, with no mask days', () => {
    const noCond = [p('shamp', 'shampoo'), p('mask', 'mask')];
    expect(maskIsConditioner(noCond)).toBe(true);
    expect(buildRoutine({ kind: 'wash', mask: false, oil: false, products: noCond, heat: false }).map((s) => s.key)).toEqual(['shampoo', 'mask']);
    expect(maskIsConditioner(shelf)).toBe(false);
    expect(buildRoutine({ kind: 'wash', mask: false, oil: false, products: shelf, heat: false }).map((s) => s.key)).toContain('conditioner');
    // her own list with the mask in place of the conditioner
    const saved = { wash: { ids: ['shamp', 'mask'], removed: ['cond'] } };
    expect(maskIsConditioner(shelf, saved.wash)).toBe(true);
    const keys = buildRoutine({ kind: 'wash', mask: false, oil: false, products: shelf, heat: false, saved }).map((s) => s.key);
    expect(keys).toContain('mask'); expect(keys).not.toContain('conditioner');
  });
});

describe('"When I wash": no plan', () => {
  it('nothing is planned: no wash, mask or oil on any day; light care shows only when the shelf has some', () => {
    const d = planDays({ start: '2026-11-10', days: 10, anchor: '2026-11-10', every: 3, free: true, have: { mask: true, oil: true, light: true } });
    expect(d.every((x) => x.kind === 'light' && !x.mask && !x.oil)).toBe(true);
    expect(planDays({ start: '2026-11-10', days: 3, anchor: '2026-11-10', every: 3, free: true, have: { mask: false, oil: false, light: false } }).map((x) => x.kind)).toEqual(['rest', 'rest', 'rest']);
  });
  it('the plan is unchanged without the free flag', () => {
    const d = planDays({ start: '2026-11-10', days: 4, anchor: '2026-11-10', every: 3, have: { mask: false, oil: false, light: true } });
    expect(d.map((x) => x.kind)).toEqual(['wash', 'light', 'light', 'wash']);
  });
});
