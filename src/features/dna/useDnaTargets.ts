import { useDnaProfile } from '../../lib/dna/useDnaProfile.ts';
import type { DnaProfile } from '../../lib/dna/types.ts';
import { useDemoProfile } from './useDnaSource.ts';

/**
 * The profile that DNA-driven targets (nutrition, water) read: the real one, or in dev with `?dnaDemo=1` the synthetic demo.
 * null when no DNA is stored or the app is locked: callers then behave exactly as without DNA.
 */
export function useDnaTargetProfile(): DnaProfile | null {
  const real = useDnaProfile();
  const demo = useDemoProfile();
  return demo.demo ? demo.profile : real.profile;
}
