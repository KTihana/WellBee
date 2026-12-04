import { useEffect } from 'react';
import { useLock } from '../../features/lock/lockStore.ts';
import { useSettings } from '../../store/settings';
import { useDna } from './dnaStore.ts';
import type { DnaProfile } from './types.ts';

export interface UseDnaProfile {
  /** 'none' = no genotypes stored (no built-in package provisioned and nothing imported) */
  status: 'locked' | 'loading' | 'none' | 'ready' | 'error';
  profile: DnaProfile | null;
  error: string | null;
  reload: () => void;
}

/**
 * The DNA profile for the current pregnancy mode and sex, computed in the worker from the encrypted genotypes and cached
 * (encrypted) in the database. Recomputes when pregnancy mode changes or provisioning completes. Cleared on lock.
 */
export function useDnaProfile(): UseDnaProfile {
  const unlocked = useLock((s) => s.status === 'unlocked');
  const pregnancy = useSettings((s) => s.pregnancy);
  const { profile, profileStatus, provision, error } = useDna();
  useEffect(() => {
    if (!unlocked) return;
    if (provision === 'checking' || provision === 'working' || provision === 'needs-pin') return; // wait until the package is in
    void useDna.getState().refreshProfile({ pregnancyMode: pregnancy });
  }, [unlocked, pregnancy, provision]);
  const status: UseDnaProfile['status'] = !unlocked ? 'locked' : profileStatus === 'ready' ? 'ready' : profileStatus === 'none' ? 'none' : profileStatus === 'error' ? 'error' : 'loading';
  return { status, profile: unlocked ? profile : null, error, reload: () => void useDna.getState().refreshProfile({ pregnancyMode: pregnancy }) };
}
