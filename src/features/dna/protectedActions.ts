import { useDna } from '../../lib/dna/dnaStore.ts';
import type { PregnancyMode } from '../../lib/dna/types.ts';
import { requestProtection } from '../lock/protect.ts';

/**
 * Adding, replacing and removing DNA re-ask for the app PIN first (fingerprint on Android later, see lock/protect.ts).
 * Nothing is parsed, encrypted or deleted before the PIN is verified. Returns false when the user cancelled.
 */
export async function importWithPin(file: File, ctx: { pregnancyMode: PregnancyMode }, reason: 'add' | 'replace' = 'add'): Promise<boolean> {
  if (!(await requestProtection(reason))) { useDna.getState().dismissImport(); return false; }
  await useDna.getState().importFile(file, ctx);
  return true;
}

export async function removeWithPin(): Promise<boolean> {
  if (!(await requestProtection('remove'))) return false;
  await useDna.getState().removeDna();
  return true;
}
