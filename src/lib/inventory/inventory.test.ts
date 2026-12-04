import { describe, expect, it } from 'vitest';
import { daysLeft, freshness, nudgeItems, useSoon, useUp } from './freshness.ts';
import { expiryFrom, inferShelf, matchFood } from './shelfLife.ts';
import { cheapestStore, groupByStore } from './stores.ts';
import { learnUsual, rankUsuals } from './usuals.ts';

const T = '2026-11-10';
describe('freshness', () => {
  it('states by days left', () => {
    expect(freshness('2026-11-10', T).state).toBe('today');
    expect(freshness('2026-11-08', T)).toEqual({ state: 'today', days: -2 });
    expect(freshness('2026-11-11', T).state).toBe('soon');
    expect(freshness('2026-11-13', T).state).toBe('soon');
    expect(freshness('2026-11-14', T).state).toBe('fresh');
    expect(freshness(undefined, T)).toEqual({ state: 'none', days: null });
    expect(daysLeft('2026-12-10', T)).toBe(30);
  });
  it('use soon is sorted and the nudge is today or tomorrow only', () => {
    const items = [{ name: 'b', expiry: '2026-11-12' }, { name: 'a', expiry: '2026-11-10' }, { name: 'c', expiry: '2026-11-11' }, { name: 'd', expiry: '2026-12-01' }, { name: 'e' }];
    expect(useSoon(items, T).map((i) => i.name)).toEqual(['a', 'c', 'b']);
    expect(nudgeItems(items, T).map((i) => i.name)).toEqual(['a', 'c']);
  });
  it('use counts down pieces, otherwise removes', () => {
    expect(useUp({ quantity: 6, unit: 'pcs' })).toEqual({ kind: 'dec', quantity: 5 });
    expect(useUp({ quantity: 1, unit: 'pcs' })).toEqual({ kind: 'remove' });
    expect(useUp({ quantity: 400, unit: 'g' })).toEqual({ kind: 'remove' });
  });
});

describe('shelf-life inference', () => {
  it('uses the table values from the brief', () => {
    expect(inferShelf('Tofu')).toMatchObject({ location: 'fridge', days: 4 });
    expect(inferShelf('Rocket')).toMatchObject({ location: 'fridge', days: 5 });
    expect(inferShelf('Eggs')).toMatchObject({ location: 'fridge', days: 21, priceId: 'eggs_10' });
    expect(inferShelf('Edamame')).toMatchObject({ location: 'freezer', days: 180 });
    expect(inferShelf('jaja')).toMatchObject({ location: 'fridge', days: 21 });
    expect(inferShelf('Rikula')).toMatchObject({ days: 5 });
  });
  it('falls back to words, then category, then no date', () => {
    expect(inferShelf('Dukat jogurt 2.8%')).toMatchObject({ location: 'fridge', days: 10 });
    expect(inferShelf('Smrznuti grah')).toMatchObject({ location: 'freezer' });
    expect(inferShelf('Rolled oats')).toMatchObject({ location: 'pantry', days: 180 });
    expect(inferShelf('Magnesium', { cat: 'supplements' }).kind).toBe('supplement');
    expect(inferShelf('Something odd')).toMatchObject({ location: 'pantry', days: null, priceId: null });
    expect(matchFood('ab')).toBeNull();
  });
  it('expiry date from the day put away', () => {
    expect(expiryFrom(T, 4)).toBe('2026-11-14');
    expect(expiryFrom(T, null)).toBeUndefined();
  });
});

describe('cheapest store', () => {
  it('picks the cheapest store, none without data', () => {
    expect(cheapestStore('banana')).toBe('Tommy');
    expect(cheapestStore(null)).toBeNull();
    expect(cheapestStore('nope')).toBeNull();
  });
  it('groups by store with Any store last', () => {
    const g = groupByStore([{ n: 1, store: 'Spar' }, { n: 2 }, { n: 3, store: 'Lidl' }, { n: 4, store: 'Spar' }]);
    expect(g.map((x) => x.store)).toEqual(['Lidl', 'Spar', null]);
    expect(g[1]!.items.map((i) => i.n)).toEqual([1, 4]);
  });
});

describe('usuals', () => {
  it('learns, ranks and hides what is in stock', () => {
    let m = learnUsual({}, 'Tofu', '2026-11-01');
    m = learnUsual(m, 'tofu', '2026-11-05');
    m = learnUsual(m, 'Eggs', '2026-11-09');
    m = learnUsual(m, 'Oats', '2026-11-02');
    expect(rankUsuals(m, [])).toEqual(['tofu', 'Eggs', 'Oats']);
    expect(rankUsuals(m, ['Tofu'])).toEqual(['Eggs', 'Oats']);
  });
});
