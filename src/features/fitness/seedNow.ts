import { useDna } from '../../lib/dna/dnaStore.ts';
import { dnaFitness } from '../../lib/fitness/dna.ts';
import { useProfile } from '../setup/profileStore.ts';
import { useSettings } from '../../store/settings';
import { useFitPrefs } from './prefs.ts';
import { seedFitness } from './seed.ts';

/** Waits (at most `ms`) until the DNA profile has settled, so the starters can use it. */
const dnaSettled = (ms: number) => new Promise<void>((resolve) => {
  const done = () => ['ready', 'none', 'error'].includes(useDna.getState().profileStatus);
  if (done()) { resolve(); return; }
  const off = useDna.subscribe(() => { if (done()) { off(); clearTimeout(id); resolve(); } });
  const id = setTimeout(() => { off(); resolve(); }, ms);
});

/**
 * Makes the Fitness starter routines without any screen or router: a plain async function, safe to call from WarmRunner (outside the router)
 * and again from Fitness (the idempotent fallback). Stable starter ids + seed() mean it never duplicates, even after a sync merge.
 */
export async function seedFitnessNow(): Promise<void> {
  if (useFitPrefs.getState().seeded) return;
  if (!useProfile.getState().loaded) await useProfile.getState().load();
  await dnaSettled(2500);
  const profile = useProfile.getState().profile;
  await seedFitness({
    have: profile?.equipment, place: profile?.trainingPlace,
    dna: dnaFitness(useDna.getState().profile), pregnant: useSettings.getState().pregnancy === 'pregnant',
  });
}
