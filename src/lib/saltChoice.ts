import type { Profile } from './db/entities.ts';

/** "Salt at home" in Edit my profile: Iodised (default) | Not iodised | Not sure. Only "Not iodised" feeds the iodine suggestion; "Not sure" counts as iodised. */
export const SALT = ['yes', 'no', 'unsure'] as const;
export type SaltChoice = (typeof SALT)[number];
export const saltChoice = (p: Pick<Partial<Profile>, 'saltNotIodised' | 'saltUnsure'>): SaltChoice => (p.saltNotIodised ? 'no' : p.saltUnsure ? 'unsure' : 'yes');
export const saltPatch = (c: SaltChoice): Pick<Profile, never> & { saltNotIodised: boolean; saltUnsure: boolean } => ({ saltNotIodised: c === 'no', saltUnsure: c === 'unsure' });
