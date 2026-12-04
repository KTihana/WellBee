import { useEffect } from 'react';
import { onRemoteApplied } from '../../lib/sync/engine.ts';
import { useLock } from '../lock/lockStore.ts';
import { follow } from './restart.ts';

/** Carries out a Restart made on another paired device: on unlock and whenever a pull brought new settings records. */
export function RestartRunner() {
  const status = useLock((s) => s.status);
  useEffect(() => {
    if (status !== 'unlocked') return;
    void follow();
    return onRemoteApplied((stores) => { if (stores.has('settings')) void follow(); });
  }, [status]);
  return null;
}
