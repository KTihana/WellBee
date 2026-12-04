import { describe, expect, it } from 'vitest';
import { foodQueryFromSpeech as q, parseSpokenFood as p } from './speechFood.ts';

describe('dictated food -> items', () => {
  it('"two scrambled eggs and a banana" is two items with counts', () => {
    expect(p('Two scrambled eggs and a banana.')).toEqual([{ query: 'scrambled eggs', qty: 2 }, { query: 'banana', qty: 1 }]);
  });
  it('commas, "with", grams, units and fillers', () => {
    expect(p('I had 150 g of Greek yogurt, some honey')).toEqual([{ query: 'greek yogurt', grams: 150 }, { query: 'honey' }]);
    expect(p('a cup of oats with walnuts')).toEqual([{ query: 'oats' }, { query: 'walnuts' }]);
    expect(p('half an avocado')).toEqual([{ query: 'avocado', qty: 0.5 }]);
  });
  it('Croatian: i / te / a / comma split, dva / dvije / pola, grams', () => {
    expect(p('Dva jaja i jedna banana.', 'hr')).toEqual([{ query: 'jaja', qty: 2 }, { query: 'banana', qty: 1 }]);
    expect(p('dvije jabuke, jogurt te 30 g oraha', 'hr')).toEqual([{ query: 'jabuke', qty: 2 }, { query: 'jogurt' }, { query: 'oraha', grams: 30 }]);
    expect(p('pola šalice zobenih pahuljica', 'hr')).toEqual([{ query: 'zobenih pahuljica' }]);
    expect(p('Pojela sam kruh a sir', 'hr')).toEqual([{ query: 'kruh' }, { query: 'sir' }]);
  });
  it('English "a" is an article, never a separator; noise and empty are safe', () => {
    expect(p('a banana')).toEqual([{ query: 'banana', qty: 1 }]);
    expect(p('[music] bread')).toEqual([{ query: 'bread' }]);
    expect(p('')).toEqual([]);
    expect(q('Two scrambled eggs and a banana.')).toBe('scrambled eggs');
  });
});
