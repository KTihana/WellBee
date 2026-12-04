import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Phase } from '../../lib/cycle.ts';
import { TIP_KINDS, TIP_REFS, tipEvidence } from './tips.ts';

const load = (f: string) => (JSON.parse(readFileSync(`docs/evidence/${f}.json`, 'utf8')).items as { id: string; grade: { badge: string } }[]);
const items = new Map([...load('baseline'), ...load('research')].map((i) => [i.id, i.grade.badge.toLowerCase()]));

const PHASES: Phase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];

describe('phase tip evidence', () => {
  it('every label is the grade of a real docs/evidence entry', () => {
    for (const ph of PHASES) for (const k of TIP_KINDS) {
      const ref = TIP_REFS[ph][k];
      if (!ref) { expect(tipEvidence(ph, k)).toBe('emerging'); continue; }
      expect(items.has(ref.id), `${ph}.${k}: ${ref.id}`).toBe(true);
      expect(items.get(ref.id), `${ph}.${k}: ${ref.id}`).toBe(ref.level);
    }
  });
});
