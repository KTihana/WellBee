import { describe, expect, it } from 'vitest';
import { doseLabel } from './doseLabel.ts';

describe('doseLabel', () => {
  it('keeps normal units and drops an empty dose', () => { expect(doseLabel({ dose: 2000, doseUnit: 'IU' }, 'en')).toBe('2000 IU'); expect(doseLabel({ dose: 0, doseUnit: 'mg' }, 'en')).toBe(''); });
  it('English capsules', () => { expect(doseLabel({ dose: 1, doseUnit: 'capsule' }, 'en')).toBe('1 capsule'); expect(doseLabel({ dose: 2, doseUnit: 'capsules' }, 'en')).toBe('2 capsules'); });
  it('Croatian plurals', () => { for (const [n, w] of [[1, 'kapsula'], [2, 'kapsule'], [4, 'kapsule'], [5, 'kapsula'], [11, 'kapsula'], [21, 'kapsula'], [22, 'kapsule']] as const) expect(doseLabel({ dose: n, doseUnit: 'capsule' }, 'hr')).toBe(`${n} ${w}`); });
});
