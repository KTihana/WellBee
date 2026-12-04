import { describe, expect, it } from 'vitest';
import { topThree } from './topActionsLogic.ts';

describe('Today top actions', () => {
  it('no DNA suggestions, nothing shown', () => { expect(topThree([], ['Omega-3'])).toEqual([]); });
  it('a suggestion already in the stack is not offered; two slugs for one supplement give one action', () => {
    const s = [{ slug: 'algal_oil_dha_epa', name: 'Algae omega-3' }, { slug: 'algal_oil_dha_epa_consider', name: 'Algae omega-3' }, { slug: 'methylfolate_if_labs_support', name: 'Methylfolate' }];
    expect(topThree(s, []).map((c) => c.slug)).toEqual(['algal_oil_dha_epa', 'methylfolate_if_labs_support']);
    expect(topThree(s, ['algae omega-3']).map((c) => c.slug)).toEqual(['methylfolate_if_labs_support']);
  });
  it('keeps at most three', () => {
    const s = ['a', 'b', 'c', 'd'].map((n) => ({ slug: n, name: n }));
    expect(topThree(s, [])).toHaveLength(3);
  });
  it('a due check-up comes first (earliest due first), then DNA suggestions; three at most', () => {
    const c = [{ id: 'b', name: 'Eye', nextDue: '2026-11-10' }, { id: 'a', name: 'Dentist', nextDue: '2026-11-01' }];
    expect(topThree([{ slug: 'x', name: 'X' }], [], c).map((r) => r.id)).toEqual(['checkup:a', 'checkup:b', 'dna-supp:x']);
    expect(topThree([{ slug: 'x', name: 'X' }, { slug: 'y', name: 'Y' }], [], c)).toHaveLength(3);
  });
});
