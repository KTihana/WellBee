import { describe, expect, it } from 'vitest';
import { highestSpf, parseSpf, spfNudge, spfOf, spfTextOf, withNameSpf } from './spf.ts';

const p = (name: string, info?: { spf?: number; spfPlus?: boolean }) => ({ name, info });

describe('SPF', () => {
  it('reads SPF from a product name', () => {
    expect(parseSpf('Daily Sunscreen SPF 50')).toEqual({ spf: 50, plus: false });
    expect(parseSpf('Sun Gel SPF50+ face')).toEqual({ spf: 50, plus: true });
    expect(parseSpf('spf 30 cream')?.spf).toBe(30);
    expect(parseSpf('Retinol 0.5%')).toBeNull();
    expect(parseSpf('Spfoo 5')).toBeNull();
  });
  it('stored value wins over the name; the name is the fallback', () => {
    expect(spfOf(p('Cream SPF 15', { spf: 30 }))).toBe(30);
    expect(spfOf(p('Cream SPF 15'))).toBe(15);
    expect(spfOf(p('Cream'))).toBeNull();
    expect(spfTextOf(p('Fluid', { spf: 50, spfPlus: true }))).toBe('SPF 50+');
  });
  it('fills the name SPF into new info without overriding a given one', () => {
    expect(withNameSpf('Tint SPF 30', {} as { spf?: number }).spf).toBe(30);
    expect(withNameSpf('Tint SPF 30', { spf: 15 }).spf).toBe(15);
    expect(withNameSpf('Tint', {} as { spf?: number })).toEqual({});
  });
  it('uses the highest SPF in a routine, never the sum', () => {
    expect(highestSpf([p('a', { spf: 30 }), p('b', { spf: 15 }), p('c SPF 50')])).toBe(50);
    expect(highestSpf([p('a'), p('b')])).toBeNull();
  });
  it('nudges only when UV is 3+ and the morning SPF is known and below 30', () => {
    expect(spfNudge(4, [p('a', { spf: 15 })])).toBe(true);
    expect(spfNudge(4, [p('a', { spf: 15 }), p('b', { spf: 30 })])).toBe(false);
    expect(spfNudge(2.4, [p('a', { spf: 15 })])).toBe(false);
    expect(spfNudge(5, [p('a')])).toBe(false);
  });
});
