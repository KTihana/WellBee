import { useEffect } from 'react';
import { useLock } from '../lock/lockStore.ts';
import * as engine from '../../lib/sync/engine.ts';
import { repos } from '../../lib/db/repos.ts';
import { emitLogChange } from '../../lib/log';
import { useProfile } from '../setup/profileStore.ts';
import { applyPrefs, startPrefSync, stopPrefSync } from './prefs.ts';
import { applyOrders, stopOrders, watchOrders } from './orderPrefs.ts';
const { initSync, stopSync } = engine;

// Dev only: lets scripts/e2e-sync.mjs drive the very same module instances the app uses (synthetic data only).
if (import.meta.env.DEV) (window as unknown as { __wbTest: unknown }).__wbTest = { repos, engine };

/** Starts background sync while the app is unlocked and stops it on lock. Also reloads whatever caches records when a pull changed them. Renders nothing. */
export function SyncRunner() {
  const status = useLock((s) => s.status);
  useEffect(() => {
    if (status !== 'unlocked') { stopSync(); stopPrefSync(); stopOrders(); return; }
    void startPrefSync().catch(() => {}).then(() => initSync());
    void applyOrders().then(watchOrders).catch(() => {});
    const off = engine.onRemoteApplied((stores) => {
      for (const s of stores) emitLogChange(s);          // screens built on the log service reload
      if (stores.has('profile')) void useProfile.getState().load();
      if (stores.has('settings')) { void applyPrefs(); void applyOrders().catch(() => {}); }
    });
    return () => { off(); stopSync(); stopPrefSync(); stopOrders(); };
  }, [status]);
  return null;
}
