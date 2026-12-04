import { describe, expect, it, vi } from 'vitest';

// i18n writes <html lang>: a bare stand-in is enough in node
vi.hoisted(() => { (globalThis as unknown as { document: unknown }).document = { documentElement: {} }; });
import i18n from '../../i18n';
import '../../features/haircare/howStrings.ts';
import '../../features/haircare/strings.ts';
import type { HairProduct, HairProductType } from '../db/hair-entities.ts';
import { directionsOf, hairRulesFor, HOW, howOf, isPrewashScalp, phaseHeadings, phaseOf, stateOfType, stepLine, waitOf } from './howTo.ts';
import { buildRoutine, type StepKey } from './routine.ts';
import { suggest } from './suggest.ts';

const p = (id: string, type: HairProductType, extra: Partial<HairProduct> = {}): HairProduct => ({ id, name: id, type, createdAt: '', updatedAt: '', ...extra });
const en = i18n.getFixedT('en') as never; const hr = i18n.getFixedT('hr') as never;
const wash = (products: HairProduct[], o: { mask?: boolean; oil?: boolean; heat?: boolean } = {}) => buildRoutine({ kind: 'wash', mask: !!o.mask, oil: !!o.oil, heat: !!o.heat, products }).map((s) => s.product?.id ?? s.key);

describe('wash-day order', () => {
  const shelf = [p('sty', 'styling'), p('serum', 'scalp'), p('leave', 'leaveIn'), p('cond', 'conditioner'), p('shamp', 'shampoo'), p('heat', 'heat'), p('oil', 'oil')];
  it('goes pre-wash oil, shampoo, conditioner, leave-in, leave-on scalp serum, heat protectant, styling', () => {
    expect(wash(shelf, { oil: true, heat: true })).toEqual(['oil', 'shamp', 'cond', 'leave', 'serum', 'heat', 'heatTool', 'sty']);
  });
  it('puts a scalp serum meant for before the wash first (right after the oil)', () => {
    const pre = p('pre', 'scalp', { name: 'Pre-wash scalp serum' });
    expect(isPrewashScalp(pre)).toBe(true);
    expect(isPrewashScalp(p('x', 'scalp', { info: { directions: 'Before shampooing, on dry scalp' } }))).toBe(true);
    expect(wash([...shelf.filter((x) => x.id !== 'serum'), pre], { oil: true })).toEqual(['oil', 'pre', 'shamp', 'cond', 'leave', 'sty']);
  });
  it('a mask takes the place of the conditioner and goes before the leave-in', () => {
    expect(wash([p('mask', 'mask'), p('shamp', 'shampoo'), p('leave', 'leaveIn')], { mask: true })).toEqual(['shamp', 'mask', 'leave']);
  });
  it('plain Shampoo / Conditioner steps land in the right place around a pre-wash serum and leave-ins', () => {
    const pre = p('pre', 'scalp', { name: 'Prewash serum' });
    expect(wash([pre, p('leave', 'leaveIn')])).toEqual(['pre', 'shampoo', 'conditioner', 'leave']);
  });
  it('the suggestion and the light day keep working', () => {
    expect(suggest(shelf, 'wash').map((x) => x.id)).toEqual(['oil', 'shamp', 'cond', 'leave', 'serum', 'heat', 'sty']);
    expect(suggest([p('serum', 'scalp'), p('leave', 'leaveIn')], 'light').map((x) => x.id)).toEqual(['serum', 'leave']);
  });
});

describe('defaults per step type', () => {
  it('every type has a state, a place and a rinse rule; only leave-on steps have a timer', () => {
    const keys = Object.keys(HOW) as StepKey[];
    expect(keys.length).toBe(12);
    for (const k of keys) { expect(['dry', 'wet', 'damp', 'dampDry']).toContain(HOW[k].state); expect(['scalp', 'lengths', 'all']).toContain(HOW[k].where); }
    expect(waitOf('mask')).toBe(300); expect(waitOf('oil')).toBe(600); expect(waitOf('conditioner')).toBe(120);
    expect(waitOf('shampoo')).toBeUndefined(); expect(waitOf('leaveIn')).toBeUndefined();
  });
  it('shampoo is wet, on the scalp, rinsed; conditioner and mask on the lengths; leave-in and protectant stay in', () => {
    expect(HOW.shampoo).toMatchObject({ state: 'wet', where: 'scalp', rinse: true });
    expect(HOW.conditioner).toMatchObject({ state: 'wet', where: 'lengths', rinse: true });
    expect(HOW.mask).toMatchObject({ state: 'wet', where: 'lengths', rinse: true });
    expect(HOW.leaveIn).toMatchObject({ state: 'damp', rinse: false });
    expect(HOW.heat).toMatchObject({ state: 'damp', rinse: false });
    expect(HOW.oil).toMatchObject({ state: 'dry', rinse: true });
    expect(HOW.dry).toMatchObject({ state: 'dry', rinse: false });
    expect(HOW.scalp).toMatchObject({ where: 'scalp', rinse: false });
  });
  it('a pre-wash scalp serum goes on dry hair and is washed out', () => {
    expect(howOf('scalp', p('s', 'scalp', { name: 'Pre-wash serum' }))).toMatchObject({ state: 'dry', rinse: true });
  });
});

describe('the one-line instruction', () => {
  it('reads "where · time, rinse" (the hair state is the subheading) in English', () => {
    expect(stepLine('shampoo', null, en)).toBe('scalp · 1–2 min, then rinse');
    expect(stepLine('mask', p('m', 'mask'), en)).toBe('lengths · 5–10 min, then rinse');
    expect(stepLine('leaveIn', null, en)).toBe('lengths · no rinse');
    expect(stepLine('scalp', null, en)).toBe('scalp · 1 min, no rinse');
  });
  it('is natural Croatian', () => {
    expect(stepLine('shampoo', null, hr)).toBe('vlasište · 1–2 min, zatim isperi');
    expect(stepLine('conditioner', null, hr)).toBe('duljine · 1–3 min, zatim isperi');
    expect(stepLine('leaveIn', null, hr)).toBe('duljine · bez ispiranja');
    expect(stepLine('dry', null, hr)).toBe('vlasište · bez ispiranja');
  });
  it('a product\'s own directions replace the defaults, as written', () => {
    const serum = p('s', 'scalp', { info: { directions: '  Daily,   on the scalp ' } });
    expect(directionsOf(serum)).toBe('Daily, on the scalp');
    expect(stepLine('scalp', serum, en)).toBe('Daily, on the scalp');
    expect(stepLine('scalp', p('s2', 'scalp'), en)).toBe('scalp · 1 min, no rinse');
    expect(stepLine('mask', p('m', 'mask', { info: { directions: 'Leave 3 min' } }), hr)).toBe('Leave 3 min');
  });
});

describe('why this order', () => {
  it('lists only the rules of the steps on the routine', () => {
    expect(hairRulesFor([{ key: 'shampoo' }, { key: 'conditioner' }])).toEqual(['order', 'scalpShampoo', 'condition']);
    expect(hairRulesFor([{ key: 'oil' }, { key: 'shampoo' }, { key: 'mask' }, { key: 'heat' }, { key: 'scalp', product: p('s', 'scalp') }])).toEqual(['order', 'prewash', 'scalpShampoo', 'maskSqueeze', 'heat', 'scalpSerum']);
  });
});

describe('hair state groups', () => {
  it('puts each step under its hair state', () => {
    expect(phaseOf('oil')).toBe('preDry');
    expect(phaseOf('scalp', p('pre', 'scalp', { name: 'Pre-wash serum' }))).toBe('preDry');
    expect(['shampoo', 'conditioner', 'mask'].map((k) => phaseOf(k as StepKey))).toEqual(['wet', 'wet', 'wet']);
    expect(['leaveIn', 'scalp', 'heat'].map((k) => phaseOf(k as StepKey))).toEqual(['damp', 'damp', 'damp']);
    expect(['styling', 'heatTool', 'dry'].map((k) => phaseOf(k as StepKey))).toEqual(['dry', 'dry', 'dry']);
  });
  it('a full wash day has one heading per hair state, in order, and no repeats', () => {
    const shelf = [p('sty', 'styling'), p('serum', 'scalp'), p('leave', 'leaveIn'), p('cond', 'conditioner'), p('shamp', 'shampoo'), p('heat', 'heat'), p('oil', 'oil'), p('dry', 'dry')];
    const steps = buildRoutine({ kind: 'wash', mask: false, oil: true, heat: true, products: shelf });
    const heads = phaseHeadings(steps).filter(Boolean);
    expect(heads).toEqual(['preDry', 'wet', 'damp', 'dry']);
  });
  it('a one-state routine has no headings', () => {
    expect(phaseHeadings([{ key: 'shampoo' }, { key: 'conditioner' }])).toEqual([undefined, undefined]);
  });
  it('the leave-on scalp serum is damp or dry; a pre-wash one is dry', () => {
    expect(howOf('scalp', p('s', 'scalp', { name: 'Pantene Grow Abundant' })).state).toBe('dampDry');
    expect(stateOfType('scalp', p('s', 'scalp', { name: 'Pantene Grow Abundant' }))).toBe('dampDry');
    expect(stateOfType('scalp', p('s', 'scalp', { name: 'Pre-wash serum' }))).toBe('dry');
    expect(stateOfType('shampoo')).toBe('wet');
    expect(stateOfType('leaveIn')).toBe('damp');
    expect((en as (k: string) => string)('hair.how.phase.wet')).toBe('In the shower · wet hair');
    expect((hr as (k: string) => string)('hair.how.phase.preDry')).toBe('Prije tuširanja · suha kosa');
    expect((hr as (k: string) => string)('hair.how.phase.damp')).toBe('Nakon ručnika · vlažna kosa');
  });
});
