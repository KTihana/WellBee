import { describe, expect, it } from 'vitest';
import { suggestTry, TRY_LIMIT, type TryData } from './suggest.ts';

const TODAY = '2026-11-13';
const label = (k: string) => k;
const empty = (over: Partial<TryData> = {}): TryData => ({
  today: TODAY, hidden: [], skinPeriod: 'am',
  water: [], mood: [], sleep: [], steps: [], weight: [], suppOwned: [], suppDone: [],
  skin: [{ date: TODAY, when: 'am', stepsDone: ['x'] }, { date: TODAY, when: 'pm', stepsDone: ['x'] }], // both routines done unless a test says otherwise
  food: [], workouts: [], completions: [], items: {}, calm: [],
  ...over,
});
const ids = (d: TryData) => suggestTry(d, label).map((e) => e.id);
/** n days back from today, as YYYY-MM-DD */
const ago = (n: number) => { const x = new Date(Date.UTC(2026, 10, 13 - n)); return x.toISOString().slice(0, 10); };

describe('Try chips: not logged today', () => {
  it('empty data: water, mood, sleep, steps only (no supplements, skin, weight)', () => {
    expect(ids(empty())).toEqual(['action:water', 'try:mood', 'try:sleep', 'try:steps']);
  });
  it('a logged item drops out; order stays fixed', () => {
    const d = empty({ water: [{ date: TODAY }], mood: [{ date: ago(1) }], sleep: [{ date: TODAY }] });
    expect(ids(d)).toEqual(['try:mood', 'try:steps']);
  });
  it('a nap does not count as the morning sleep', () => {
    expect(ids(empty({ sleep: [{ date: TODAY, kind: 'nap' }] }))).toContain('try:sleep');
  });
  it('steps count only when above zero today', () => {
    expect(ids(empty({ steps: [{ date: TODAY, steps: 0 }] }))).toContain('try:steps');
    expect(ids(empty({ steps: [{ date: TODAY, steps: 4200 }] }))).not.toContain('try:steps');
  });
  it('supplements: only when she owns some and none is ticked today', () => {
    expect(ids(empty())).not.toContain('try:supplements');
    expect(ids(empty({ suppOwned: ['s1', 's2'], suppDone: [] }))).toContain('try:supplements');
    expect(ids(empty({ suppOwned: ['s1', 's2'], suppDone: ['s2'] }))).not.toContain('try:supplements');
  });
  it('skincare shows the period that is next, until it is ticked', () => {
    expect(ids(empty({ skinPeriod: 'am', skin: [] }))).toContain('try:skincare:am');
    expect(ids(empty({ skinPeriod: 'pm', skin: [] }))).toContain('try:skincare:pm');
    expect(ids(empty({ skinPeriod: 'am' }))).not.toContain('try:skincare:am');
    const ticked = empty({ skinPeriod: 'pm', skin: [{ date: TODAY, when: 'pm', stepsDone: ['x'] }] });
    expect(ids(ticked)).not.toContain('try:skincare:pm');
    expect(ids(empty({ skinPeriod: 'am', skin: [{ date: TODAY, when: 'pm', stepsDone: ['x'] }] }))).toContain('try:skincare:am');
    expect(ids(empty({ skinPeriod: 'am', skin: [{ date: TODAY, when: 'am', stepsDone: [] }] }))).toContain('try:skincare:am');
  });
  it('weight only when usually logged (3+ days in 30) and not today', () => {
    expect(ids(empty())).not.toContain('try:weight');
    const two = [{ date: ago(2), weightKg: 80 }, { date: ago(3), weightKg: 80 }];
    expect(ids(empty({ weight: two }))).not.toContain('try:weight');
    const usual = [...two, { date: ago(4), weightKg: 80 }];
    expect(ids(empty({ weight: usual }))).toContain('try:weight');
    expect(ids(empty({ weight: [...usual, { date: TODAY, weightKg: 79 }] }))).not.toContain('try:weight');
  });
  it('weight days older than 30 do not make it usual', () => {
    const old = [2, 3, 4].map((n) => ({ date: ago(40 + n), weightKg: 80 }));
    expect(ids(empty({ weight: old }))).not.toContain('try:weight');
  });
});

describe('Try chips: sections switched off', () => {
  it('hidden sections give no chips for their items', () => {
    const d = empty({ hidden: ['sleep', 'fitness', 'skincare', 'nutrition'], suppOwned: ['s1'], skinPeriod: 'am', skin: [],
      weight: [1, 2, 3].map((n) => ({ date: ago(n), weightKg: 80 })) });
    expect(ids(d)).toEqual(['action:water', 'try:mood']);
  });
  it('a hidden section also hides its most-used items', () => {
    const d = empty({ hidden: ['fitness'], workouts: [{ date: ago(1), title: 'Strength A' }, { date: ago(2), title: 'Strength A' }] });
    expect(ids(d)).not.toContain('try:workout:strength a');
  });
  it('mood and water have no section, so they stay on', () => {
    expect(ids(empty({ hidden: ['sleep', 'fitness', 'skincare', 'nutrition', 'health', 'calendar', 'cycle', 'haircare', 'dna'] }))).toEqual(['action:water', 'try:mood']);
  });
});

describe('Try chips: most used (30 days)', () => {
  it('counts foods; a single use is not a suggestion', () => {
    const d = empty({ food: [
      { date: ago(1), name: 'Oats', foodRef: { kind: 'food', id: 'oats' } },
      { date: ago(5), name: 'Oats', foodRef: { kind: 'food', id: 'oats' } },
      { date: ago(2), name: 'Tuna', foodRef: { kind: 'food', id: 'tuna' } },
    ] });
    const got = suggestTry(d, label);
    expect(got.map((e) => e.id)).toContain('food:oats');
    expect(got.find((e) => e.id === 'food:oats')).toMatchObject({ title: 'Oats', to: '/nutrition/inventory' });
    expect(got.map((e) => e.id)).not.toContain('food:tuna');
  });
  it('recipes and free-text foods get their own chips', () => {
    const d = empty({ food: [
      { date: ago(1), name: 'Soup', foodRef: { kind: 'recipe', id: 'r1' } }, { date: ago(2), name: 'Soup', foodRef: { kind: 'recipe', id: 'r1' } },
      { date: ago(1), name: 'Egg' }, { date: ago(2), name: 'egg' },
    ] });
    const got = suggestTry(d, label);
    expect(got.find((e) => e.id === 'recipe:r1')?.to).toBe('/nutrition/recipes?open=r1');
    expect(got.find((e) => e.id === 'try:food:egg')).toMatchObject({ title: 'Egg', to: '/nutrition/diary' }); // most recent spelling wins
  });
  it('uses older than 30 days are ignored (window is today and 29 days back)', () => {
    const old = [{ date: ago(30), name: 'Old', foodRef: { kind: 'food', id: 'old' } }, { date: ago(31), name: 'Old', foodRef: { kind: 'food', id: 'old' } }];
    expect(ids(empty({ food: old }))).not.toContain('food:old');
    const edge = [{ date: ago(29), name: 'Edge', foodRef: { kind: 'food', id: 'edge' } }, { date: ago(29), name: 'Edge', foodRef: { kind: 'food', id: 'edge' } }];
    expect(ids(empty({ food: edge }))).toContain('food:edge');
  });
  it('ranks by count, then by most recent use', () => {
    const d = empty({
      food: [
        { date: ago(1), name: 'A', foodRef: { kind: 'food', id: 'a' } }, { date: ago(2), name: 'A', foodRef: { kind: 'food', id: 'a' } },
        { date: ago(3), name: 'B', foodRef: { kind: 'food', id: 'b' } }, { date: ago(4), name: 'B', foodRef: { kind: 'food', id: 'b' } },
        { date: ago(3), name: 'B', foodRef: { kind: 'food', id: 'b' } },
      ],
    });
    const mostUsed = suggestTry(d, label).filter((e) => e.id.startsWith('food:')).map((e) => e.id);
    expect(mostUsed).toEqual(['food:b', 'food:a']); // B has 3 uses, A has 2
    // tie at 2 uses: the one used more recently wins
    const tie = empty({ food: [
      { date: ago(10), name: 'Old one', foodRef: { kind: 'food', id: 'o' } }, { date: ago(11), name: 'Old one', foodRef: { kind: 'food', id: 'o' } },
      { date: ago(1), name: 'New one', foodRef: { kind: 'food', id: 'n' } }, { date: ago(2), name: 'New one', foodRef: { kind: 'food', id: 'n' } },
    ] });
    expect(suggestTry(tie, label).filter((e) => e.id.startsWith('food:')).map((e) => e.id)).toEqual(['food:n', 'food:o']);
  });
  it('workouts count by routine when there is one, else by title', () => {
    const d = empty({ workouts: [
      { date: ago(1), title: 'Push day', routineId: 'rt1' }, { date: ago(2), title: 'Push day (old name)', routineId: 'rt1' },
      { date: ago(3), title: 'Walk' }, { date: ago(4), title: 'walk' },
    ] });
    const got = suggestTry(d, label);
    expect(got.find((e) => e.id === 'try:routine:rt1')).toMatchObject({ title: 'Push day', to: '/fitness/today' });
    expect(got.map((e) => e.id)).toContain('try:workout:walk');
  });
  it('calendar completions use the item type for the page, and only count done ones', () => {
    const d = empty({
      items: { i1: { title: 'Creatine', type: 'supplement' }, i2: { title: 'Call mum', type: 'custom' } },
      completions: [
        { date: ago(1), itemId: 'i1', status: 'done' }, { date: ago(2), itemId: 'i1', status: 'done' },
        { date: ago(1), itemId: 'i2', status: 'done' }, { date: ago(2), itemId: 'i2', status: 'skipped' },
      ],
    });
    const got = suggestTry(d, label);
    expect(got.find((e) => e.id === 'try:done:i1')).toMatchObject({ title: 'Creatine', to: '/nutrition/supplements' });
    expect(got.map((e) => e.id)).not.toContain('try:done:i2');
  });
  it('calm moments reuse the search actions (same id and run)', () => {
    const d = empty({ calm: [{ date: ago(1), kind: 'breathing' }, { date: ago(2), kind: 'breathing' }, { date: ago(3), kind: 'bodyScan' }, { date: ago(4), kind: 'bodyScan' }] });
    const got = suggestTry(d, label);
    expect(got.find((e) => e.id === 'action:breathe')).toMatchObject({ run: 'calm:breathing', title: 'search.try.breathe' });
    expect(got.map((e) => e.id).some((id) => id.includes('bodyScan'))).toBe(false);
  });
});

describe('Try chips: ranking, dedupe, limit', () => {
  it('not-logged-today chips come before most-used ones', () => {
    const d = empty({ food: [{ date: ago(1), name: 'Oats', foodRef: { kind: 'food', id: 'oats' } }, { date: ago(2), name: 'Oats', foodRef: { kind: 'food', id: 'oats' } }] });
    const list = ids(d);
    expect(list.indexOf('try:steps')).toBeLessThan(list.indexOf('food:oats'));
    expect(list[list.length - 1]).toBe('food:oats');
  });
  it('never more than the limit, and no duplicate ids', () => {
    const food = Array.from({ length: 12 }, (_, i) => [
      { date: ago(1), name: `F${i}`, foodRef: { kind: 'food' as const, id: `f${i}` } },
      { date: ago(2), name: `F${i}`, foodRef: { kind: 'food' as const, id: `f${i}` } },
    ]).flat();
    const d = empty({ food, suppOwned: ['s'], skinPeriod: 'am', weight: [1, 2, 3].map((n) => ({ date: ago(n), weightKg: 80 })) });
    const list = ids(d);
    expect(list.length).toBe(TRY_LIMIT);
    expect(new Set(list).size).toBe(list.length);
  });
  it('a custom limit is respected', () => {
    expect(suggestTry(empty(), label, 2)).toHaveLength(2);
  });
  it('empty data gives the not-logged chips only', () => {
    expect(suggestTry(empty(), label).every((e) => e.id.startsWith('action:') || e.id.startsWith('try:'))).toBe(true);
  });
  it('fully logged day with no history gives nothing', () => {
    const d = empty({ water: [{ date: TODAY }], mood: [{ date: TODAY }], sleep: [{ date: TODAY }], steps: [{ date: TODAY, steps: 1 }] });
    expect(suggestTry(d, label)).toEqual([]);
  });
});
