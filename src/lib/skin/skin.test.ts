import { describe, expect, it } from 'vitest';
import type { SkinNight, SkinProduct } from '../db/entities.ts';
import { addDays, isoWeekday, parseDate } from '../recurrence.ts';
import { guessType, isStrong } from './catalog.ts';
import { findClashes } from './clash.ts';
import { skinDna, NO_DNA } from './dna.ts';
import { expiryOf } from './expiry.ts';
import { haveFrom, planNights, swapOverrides, type PlanInput } from './plan.ts';
import { buildRoutine, routineMinutes, stepProducts } from './routine.ts';
import { checkIngredients, parseInci } from './ingredients.ts';
import { patchState } from './patch.ts';
import { effective, eligible, forNight, savedFrom, suggest } from './suggest.ts';
import { monthGrid, normalFeel, recentFeels, weekOf } from './tracker.ts';
import type { DnaProfile } from '../dna/types.ts';

const P = (type: SkinProduct['type'], name: string = type, extra: Partial<SkinProduct> = {}): SkinProduct => ({ id: `p-${name}`, createdAt: '', updatedAt: '', name, type, ...extra });
const MON = '2026-11-02'; // a Monday
const base = (have: PlanInput['have'], extra: Partial<PlanInput> = {}): PlanInput => ({ start: MON, days: 28, have, ...extra });
const SUBSETS: PlanInput['have'][] = [];
for (const R of [false, true]) for (const A of [false, true]) for (const G of [false, true]) SUBSETS.push({ R, A, G });
const isActive = (n: SkinNight) => n !== 'C';

describe('auto skin cycling', () => {
  it('never puts two active nights side by side, for every shelf, including the wrap from one week to the next', () => {
    for (const have of SUBSETS) for (const slowStart of [false, true]) {
      const plan = planNights(base(have, { slowStart }));
      plan.forEach((n, i) => { if (i && isActive(n.night)) expect(isActive(plan[i - 1].night), JSON.stringify(have)).toBe(false); });
    }
  });
  it('plans only what is on the shelf; an empty shelf is all recovery', () => {
    expect(planNights(base({ R: false, A: false, G: false })).every((n) => n.night === 'C')).toBe(true);
    const only = planNights(base({ R: false, A: true, G: false }));
    expect(new Set(only.map((n) => n.night))).toEqual(new Set(['A', 'C']));
  });
  it('is stable: a night depends on its weekday, not on where the window starts', () => {
    const a = planNights(base({ R: true, A: true, G: true }));
    const b = planNights({ ...base({ R: true, A: true, G: true }), start: addDays(MON, 3), days: 7 });
    for (const n of b) expect(a.find((x) => x.date === n.date)?.night).toBe(n.night);
  });
  it('one retinol, glycolic and azelaic each: Tue R, Thu G, Sat A (recovery on the other nights)', () => {
    const wk = planNights(base({ R: true, A: true, G: true }, { days: 7 })).map((n) => n.night).join('');
    expect(wk).toBe('CRCGCAC');
  });
  it('two kinds: the first gets two nights, the second one', () => {
    expect(planNights(base({ R: true, A: true, G: false }, { days: 7 })).map((n) => n.night).join('')).toBe('CRCACRC');
  });
  it('the period makes retinol and glycolic nights recovery nights, azelaic stays', () => {
    const all = base({ R: true, A: true, G: true }, { days: 7, gentle: () => true });
    const plan = planNights(all);
    expect(plan.map((n) => n.night).join('')).toBe('CCCCCAC');
    expect(plan[1].reason).toBe('period');
  });
  it('only the period days are gentler', () => {
    const plan = planNights(base({ R: true, A: false, G: false }, { days: 7, gentle: (d) => d === '2026-11-03' }));
    expect(plan.map((n) => n.night).join('')).toBe('CCCCCRC');
  });
  it('pregnancy: no retinol at all, glycolic stays (flagged elsewhere), trying counts too', () => {
    for (const pregnancy of ['pregnant', 'trying'] as const) {
      const plan = planNights(base({ R: true, A: true, G: true }, { pregnancy }));
      expect(plan.some((n) => n.night === 'R')).toBe(false);
      expect(plan.some((n) => n.night === 'G')).toBe(true);
    }
    expect(planNights(base({ R: true, A: false, G: false }, { pregnancy: 'pregnant' })).every((n) => n.night === 'C')).toBe(true);
  });
  it('DNA slow start: strong actives once a week, azelaic unchanged', () => {
    const wk = (have: PlanInput['have']) => planNights(base(have, { days: 7, slowStart: true })).map((n) => n.night).join('');
    expect(wk({ R: true, A: false, G: false })).toBe('CRCCCCC');
    expect(wk({ R: true, A: false, G: true })).toBe('CRCGCCC');
    expect(wk({ R: false, A: true, G: false })).toBe('CACCCAC');
  });
  it('swaps stick, but only to an active she has and never retinol in pregnancy', () => {
    const have = { R: true, A: false, G: false };
    const plan = planNights(base(have, { days: 7 }));
    const swaps = swapOverrides(plan, '2026-11-03', '2026-11-04'); // Tue (R) <-> Wed (C)
    const moved = planNights(base(have, { days: 7, swaps }));
    expect(moved[1]).toMatchObject({ night: 'C', swapped: true, auto: 'R' });
    expect(moved[2]).toMatchObject({ night: 'R', swapped: true, auto: 'C' });
    expect(planNights(base({ R: false, A: false, G: false }, { days: 7, swaps: { '2026-11-04': 'R' } }))[2].night).toBe('C');
    expect(planNights(base(have, { days: 7, pregnancy: 'pregnant', swaps: { '2026-11-04': 'R' } }))[2].night).toBe('C');
  });
  it('her own days for an active replace the automatic spacing for that active only', () => {
    const plan = planNights(base({ R: true, A: false, G: true }, { days: 7, custom: { R: [1, 4] } })); // Mon + Thu retinol; glycolic keeps its template
    expect(plan.map((n) => n.night)).toEqual(['R', 'G', 'C', 'R', 'C', 'G', 'C']);
    expect(planNights(base({ R: true, A: false, G: false }, { days: 7, pregnancy: 'pregnant', custom: { R: [1] } })).every((n) => n.night === 'C')).toBe(true);
    expect(planNights(base({ R: false, A: false, G: false }, { days: 7, custom: { R: [1] } })).every((n) => n.night === 'C')).toBe(true);
  });
  it('haveFrom reads the shelf', () => {
    expect(haveFrom([P('retinoid'), P('cleanser'), P('aha')])).toEqual({ R: true, A: false, G: true });
  });
});

describe('routines', () => {
  const shelf = [P('cleanser', 'Gel'), P('moisturiser', 'Cream'), P('spf', 'Sun'), P('retinoid', 'Retinol'), P('aha', 'Glycolic'), P('azelaic', 'Azelaic'), P('vitc', 'C serum'), P('niacinamide', 'Niac')];
  it('every night uses at most one strong active', () => {
    for (const night of ['R', 'A', 'G', 'C'] as SkinNight[]) {
      const steps = buildRoutine({ when: 'pm', night, products: shelf, buffer: true });
      expect(stepProducts(steps).filter(isStrong).length).toBeLessThanOrEqual(1);
    }
  });
  it('a retinol night: cleanse (dry 5 min), buffer, retinol, moisturiser, about 10 minutes', () => {
    const lean = shelf.filter((p) => p.type !== 'niacinamide');
    const steps = buildRoutine({ when: 'pm', night: 'R', products: lean, buffer: true });
    expect(steps.map((s) => s.key)).toEqual(['cleanse', 'buffer', 'active', 'moisturise']);
    expect(steps[0].waitSec).toBe(300);
    expect(steps[2].product?.name).toBe('Retinol');
    expect(routineMinutes(steps)).toBe(10);
  });
  it('serums sit between the cleanser and the active, in layering order', () => {
    expect(buildRoutine({ when: 'pm', night: 'R', products: shelf }).map((s) => s.key)).toEqual(['cleanse', 'niacinamide', 'active', 'moisturise']);
  });
  it('no buffer step without the DNA flag; azelaic does not wait; recovery adds niacinamide', () => {
    expect(buildRoutine({ when: 'pm', night: 'R', products: shelf }).some((s) => s.key === 'buffer')).toBe(false);
    expect(buildRoutine({ when: 'pm', night: 'A', products: shelf })[0].waitSec).toBeUndefined();
    expect(buildRoutine({ when: 'pm', night: 'C', products: shelf }).map((s) => s.key)).toEqual(['cleanse', 'niacinamide', 'moisturise']);
    expect(buildRoutine({ when: 'pm', night: 'A', products: shelf }).map((s) => s.product?.name)).toEqual(['Gel', 'Niac', 'Azelaic', 'Cream']);
  });
  it('an active she does not own is skipped; an empty shelf still gives plain steps', () => {
    expect(buildRoutine({ when: 'pm', night: 'R', products: [P('cleanser')] }).map((s) => s.key)).toEqual(['cleanse', 'moisturise']);
    expect(buildRoutine({ when: 'pm', night: 'C', products: [] }).map((s) => s.key)).toEqual(['cleanse', 'moisturise']);
  });
  it('morning: cleanse, vitamin C, moisturiser, SPF', () => {
    expect(buildRoutine({ when: 'am', night: 'C', products: shelf }).map((s) => s.key)).toEqual(['cleanse', 'vitc', 'niacinamide', 'moisturise', 'spf']);
    expect(buildRoutine({ when: 'am', night: 'C', products: [] }).map((s) => s.key)).toEqual(['cleanse', 'moisturise', 'spf']);
  });
  it('the Lazy version is two steps without timers', () => {
    const pm = buildRoutine({ when: 'pm', night: 'R', products: shelf, buffer: true, lazy: true });
    expect(pm.map((s) => s.key)).toEqual(['cleanse', 'moisturise']);
    expect(pm.every((s) => !s.waitSec)).toBe(true);
    expect(buildRoutine({ when: 'am', night: 'C', products: shelf, lazy: true }).map((s) => s.key)).toEqual(['moisturise', 'spf']);
  });
  it('a vitamin C she moved to the evening lands in the evening routine (no sourced clash, so no warning)', () => {
    const c = P('vitc', 'C', { use: 'pm' });
    const steps = buildRoutine({ when: 'pm', night: 'R', products: [P('retinoid'), c] });
    expect(steps.some((s) => s.key === 'vitc')).toBe(true);
    expect(findClashes(stepProducts(steps), 'off', true).map((x) => x.id)).not.toContain('retinoidAcid');
  });
});

describe('clashes', () => {
  it('retinol + acid on the shelf is a note (the plan keeps them apart); in one routine it warns', () => {
    const ps = [P('retinoid'), P('aha')];
    expect(findClashes(ps)).toEqual([{ id: 'retinoidAcid', level: 'note' }]);
    expect(findClashes(ps, 'off', true)).toEqual([{ id: 'retinoidAcid', level: 'warn' }]);
  });
  it('vitamin C with a retinoid is not flagged: no reliable source, and the morning/evening split keeps them apart', () => {
    expect(findClashes([P('retinoid'), P('vitc')])).toEqual([]);
    expect(findClashes([P('retinoid'), P('vitc', 'c', { use: 'both' })])).toEqual([]);
  });
  it('pregnancy: retinol is unsafe, acids need a doctor, azelaic and niacinamide are fine', () => {
    expect(findClashes([P('retinoid'), P('aha'), P('azelaic'), P('niacinamide')], 'pregnant').map((c) => c.id)).toEqual(['retinoidAcid', 'pregRetinoid', 'pregAcid']);
    expect(findClashes([P('azelaic'), P('niacinamide'), P('spf')], 'trying')).toEqual([]);
  });
});

describe('expiry', () => {
  it('not opened has no clock', () => expect(expiryOf(P('retinoid'), '2026-11-10').status).toBe('unopened'));
  it('opened + months after opening: good, soon (30 days), expired', () => {
    const p = P('vitc', 'c', { openedOn: '2026-05-10' }); // 6 months -> 2026-11-10
    expect(expiryOf(p, '2026-11-10')).toMatchObject({ status: 'soon', on: '2026-11-10', days: 0 });
    expect(expiryOf(p, '2026-11-11').status).toBe('expired');
    expect(expiryOf(p, '2026-10-11').status).toBe('soon');
    expect(expiryOf(p, '2026-10-10').status).toBe('good');
    expect(expiryOf({ ...p, paoMonths: 12 }, '2026-11-11').status).toBe('good');
  });
  it('month ends clamp (31 Aug + 6 months)', () => expect(expiryOf(P('vitc', 'c', { openedOn: '2026-08-31' }), '2026-01-01').on).toBe('2027-02-28'));
});

describe('tracker', () => {
  it('the week is Monday first', () => {
    expect(weekOf('2026-11-10')).toEqual(['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15']);
    expect(weekOf('2026-11-10')[0]).toBe('2026-11-09');
    expect(isoWeekday(parseDate(weekOf('2026-11-15')[0]))).toBe(1);
  });
  it('the month grid starts on the right weekday', () => {
    const g = monthGrid('2026-11-10'); // 1 Nov 2026 is a Sunday
    expect(g.cells.slice(0, 6).every((c) => c === null)).toBe(true);
    expect(g.cells[6]).toBe('2026-11-01');
    expect(g.days).toBe(30); expect(g.sofar).toBe(10);
  });
});

describe('check-in faces', () => {
  it('older skin words map to the nearest shared face; faces stay as they are', () => {
    expect(['clear', 'dry', 'breakout', 'irritated', 'great', 'rough', 'x', undefined].map((f) => normalFeel(f))).toEqual(['good', 'okay', 'low', 'rough', 'great', 'rough', undefined, undefined]);
  });
  it('recentFeels returns up to n logged check-ins oldest first, skipping unlogged days', () => {
    const r = recentFeels({ '2026-11-10': 'clear', '2026-11-08': 'great', '2026-10-01': 'low' }, '2026-11-10', 4);
    expect(r).toEqual(['low', 'great', 'good']);
  });
});

describe('type guess and DNA', () => {
  it('guesses the type from the name', () => {
    expect(guessType('Retinol 0.5% serum')).toBe('retinoid');
    expect(guessType('Glycolic acid toner')).toBe('aha');
    expect(guessType('Gentle foaming cleanser')).toBe('cleanser');
    expect(guessType('Daily SPF 50')).toBe('spf');
    expect(guessType('Vitamin C serum')).toBe('vitc');
    expect(guessType('Something')).toBe('other');
  });
  const prof = (genes: Record<string, { g: string; copies: number }>, slow = false, spf?: number): DnaProfile => ({
    markers: Object.entries(genes).map(([gene, v]) => ({ id: gene, gene, rsids: [], category: 'skin', tier: 'trait', evidence: gene === 'BNC2' ? 'preliminary' : 'strong', magnitude: 0, status: 'ok', genotype: v.g, copies: v.copies })),
    lists: slow ? { 'skin.routine': [{ op: 'prefer', value: 'introduce_actives_slowly', evidence: 'strong', traces: [{ gene: 'OVOL1' } as never] }] } : {},
    targets: spf ? { 'skin.spfMin': { add: 0, min: spf, contributions: [] } } : {},
  } as unknown as DnaProfile);
  it('no DNA: nothing changes', () => expect(skinDna(null)).toEqual(NO_DNA));
  it('BNC2 or OVOL1 with an effect allele sets the under-eye buffer', () => {
    expect(skinDna(prof({ BNC2: { g: 'CT', copies: 1 } })).buffer).toBe(true);
    expect(skinDna(prof({ BNC2: { g: 'CC', copies: 0 }, OVOL1: { g: 'AA', copies: 0 } })).buffer).toBe(false);
  });
  it('the slow-start list entry sets slowStart and the buffer, and the SPF minimum is read', () => {
    const d = skinDna(prof({ OVOL1: { g: 'GG', copies: 2 } }, true, 30));
    expect(d).toMatchObject({ slowStart: true, buffer: true, spfMin: 30, genes: ['OVOL1'] });
    expect(d.notes.map((n) => n.gene)).toEqual(['OVOL1']);
  });
});

describe('suggested routine', () => {
  const full = [P('spf', 'Sun'), P('moisturiser', 'Cream'), P('oil', 'Oil'), P('retinoid', 'Ret'), P('vitc', 'C'), P('toner', 'Tonic'), P('cleanser', 'Gel'), P('aha', 'Acid'), P('niacinamide', 'Niac')];
  const names = (l: SkinProduct[]) => l.map((p) => p.name);
  it('morning: thin to thick, vitamin C in, retinoid / acid / oil out, SPF last, at most two supporting layers (the toner is a spare)', () => {
    expect(names(suggest(full, 'am'))).toEqual(['Gel', 'C', 'Niac', 'Cream', 'Sun']);
  });
  it('evening: acid and retinoid in, vitamin C out (morning), oil last, no SPF', () => {
    expect(names(suggest(full, 'pm'))).toEqual(['Gel', 'Acid', 'Tonic', 'Niac', 'Ret', 'Cream', 'Oil']);
  });
  it('the product use (morning / evening / both) moves serums; for SPF and retinoid it is her own choice (the default stays morning / evening)', () => {
    expect(eligible(P('vitc', 'c', { use: 'both' }), 'pm')).toBe(true);
    expect(eligible(P('niacinamide', 'n', { use: 'am' }), 'pm')).toBe(false);
    expect(eligible(P('retinoid', 'r', { use: 'am' }), 'am')).toBe(true); // dragged to Morning on purpose: allowed
    expect(eligible(P('retinoid', 'r'), 'am')).toBe(false);
    expect(eligible(P('spf', 's', { use: 'pm' }), 'am')).toBe(false);
    expect(eligible(P('spf', 's'), 'am')).toBe(true);
  });
  it('a new shelf product slots into her edited routine at its place; one she removed never comes back', () => {
    const cleanser = P('cleanser', 'Gel'), cream = P('moisturiser', 'Cream'), niac = P('niacinamide', 'Niac');
    const toner = P('toner', 'Tonic');
    expect(names(effective([cleanser, cream], 'pm', { ids: [cream.id, cleanser.id], removed: [] }))).toEqual(['Cream', 'Gel']); // her order is kept
    expect(names(effective([cleanser, cream, niac, toner], 'pm', { ids: [cleanser.id, cream.id], removed: [] }))).toEqual(['Gel', 'Tonic', 'Niac', 'Cream']);
    const withNew = [cleanser, cream, niac, toner];
    const removed = { ids: [cleanser.id, cream.id], removed: [niac.id] };
    expect(names(effective(withNew, 'pm', removed))).not.toContain('Niac');
  });
  it('one product per type: the one marked for the time of day, else the most recently added; the others are not suggested', () => {
    const daily = P('moisturiser', 'Daily', { createdAt: '2026-01-01T00:00:00Z' }), barrier = P('moisturiser', 'Barrier', { createdAt: '2026-03-01T00:00:00Z' });
    expect(names(suggest([daily, barrier], 'am'))).toEqual(['Barrier']); // newest wins
    const amCream = P('moisturiser', 'Day', { use: 'am', createdAt: '2026-01-01T00:00:00Z' });
    expect(names(suggest([amCream, barrier], 'am'))).toEqual(['Day']); // marked for the morning beats a newer one
    expect(names(suggest([amCream, barrier], 'pm'))).toEqual(['Barrier']);
    expect(names(effective([daily, barrier], 'am', { ids: [daily.id], removed: [] }))).toEqual(['Daily']); // a new second cream is not forced in
    expect(names(effective([daily, barrier], 'am', { ids: [daily.id, barrier.id], removed: [] }))).toEqual(['Daily', 'Barrier']); // but she can add it
  });
  it('products that left the shelf drop out; edits are saved with what she removed', () => {
    const a = P('cleanser', 'A'), b = P('moisturiser', 'B');
    expect(names(effective([a], 'pm', { ids: [a.id, b.id], removed: [] }))).toEqual(['A']);
    const rec = savedFrom([b], null, [a, b], 'pm');
    expect(rec).toEqual({ ids: [b.id], removed: [a.id] });
    expect(savedFrom([a, b], rec, [a, b], 'pm').removed).toEqual([]); // added back
  });
  it('only the night\'s own active stays in the evening list; none by day', () => {
    const l = suggest(full, 'pm');
    expect(names(forNight(l, 'R', 'pm'))).toEqual(['Gel', 'Tonic', 'Niac', 'Ret', 'Cream', 'Oil']);
    expect(names(forNight(l, 'G', 'pm'))).toEqual(['Gel', 'Acid', 'Tonic', 'Niac', 'Cream', 'Oil']);
    expect(names(forNight(l, 'C', 'pm'))).toEqual(['Gel', 'Tonic', 'Niac', 'Cream', 'Oil']);
  });
  it('an edited routine shows exactly her list (no plain steps); skipped products drop out', () => {
    const g = P('cleanser', 'Gel'), c = P('moisturiser', 'Cream');
    expect(buildRoutine({ when: 'pm', night: 'C', products: [g, c], saved: { ids: [c.id], removed: [g.id] } }).map((s) => s.key)).toEqual(['moisturise']);
    expect(buildRoutine({ when: 'pm', night: 'C', products: [g, c], skipped: new Set([g.id]) }).map((s) => s.key)).toEqual(['moisturise']);
  });
});

describe('patch test', () => {
  it('3 days of testing, 14 weeks-days of build-up, then done; not started = none', () => {
    const p = (patchOn?: string) => ({ patchOn });
    expect(patchState(p(), '2026-11-10')).toEqual({ state: 'none' });
    expect(patchState(p('2026-11-10'), '2026-11-10')).toEqual({ state: 'testing', day: 1 });
    expect(patchState(p('2026-11-10'), '2026-11-12')).toEqual({ state: 'testing', day: 3 });
    expect(patchState(p('2026-11-10'), '2026-11-13')).toEqual({ state: 'buildup', day: 1 });
    expect(patchState(p('2026-11-10'), '2026-11-26')).toEqual({ state: 'buildup', day: 14 });
    expect(patchState(p('2026-11-10'), '2026-11-27')).toEqual({ state: 'done' });
  });
  it('a build-up active gets one night a week', () => {
    const wk = (slowKinds: PlanInput['slowKinds']) => planNights(base({ R: true, A: false, G: false }, { days: 7, slowKinds })).map((n) => n.night).join('');
    expect(wk({ R: true })).toBe('CRCCCCC');
    expect(wk(undefined)).toBe('CRCCCRC');
  });
});

describe('ingredient checker', () => {
  const ctx = (pregnancy: 'off' | 'pregnant' = 'off', ...types: SkinProduct['type'][]) => ({ pregnancy, shelf: types.map((t) => ({ type: t })) });
  const flags = (text: string, c = ctx()) => checkIngredients(text, c).map((f) => `${f.flag}:${f.term}${f.with ? `>${f.with}` : ''}`);
  it('flags fragrance and irritants', () => {
    expect(flags('Aqua, Glycerin, Parfum, Linalool, Alcohol Denat.')).toEqual(['fragrance:Parfum', 'fragrance:Linalool', 'irritant:Alcohol Denat.']);
  });
  it('a clean list has no flags', () => expect(flags('Aqua, Glycerin, Niacinamide, Panthenol')).toEqual([]));
  it('pregnancy flags retinoids and salicylic acid only when the mode is on', () => {
    expect(flags('Aqua, Retinol, Salicylic Acid')).toEqual([]);
    expect(flags('Aqua, Retinol, Salicylic Acid', ctx('pregnant'))).toEqual(['pregnancy:Retinol', 'pregnancy:Salicylic Acid']);
  });
  it('clashes with the shelf, either way round', () => {
    expect(flags('Aqua, Retinol', ctx('off', 'aha', 'vitc'))).toEqual(['clash:Retinol>aha', 'clash:Retinol>vitc']);
    expect(flags('Aqua, Glycolic Acid, Ascorbic Acid', ctx('off', 'retinoid'))).toEqual(['clash:Glycolic Acid>retinoid', 'clash:Ascorbic Acid>retinoid']);
  });
  it('splits on commas, semicolons and new lines', () => expect(parseInci('A, B;C\n D')).toEqual(['A', 'B', 'C', 'D']));
});
