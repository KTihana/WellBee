import { useEffect, useState, type ReactNode } from 'react';
import { useBackup } from '../backup/store.ts';
import { Setup } from './Setup.tsx';
import { useProfile } from './profileStore.ts';
import { useLock } from '../lock/lockStore.ts';

/**
 * Loads the profile after unlock and shows the first-launch setup until it is finished or postponed ("Set up later").
 * Also on plain-http dev (no lock): setup is skipped there, because there is no encrypted store to save it to.
 */
export function SetupGate({ children }: { children: ReactNode }) {
  const status = useLock((s) => s.status);
  const { loaded, profile } = useProfile();
  const [hash, setHash] = useState(() => (typeof location === 'undefined' ? '' : location.hash));
  useEffect(() => { const f = () => setHash(location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    if (status === 'unlocked' || status === 'insecure') { void useProfile.getState().load(); void useBackup.getState().refresh(); }
    else { useProfile.getState().reset(); useBackup.getState().reset(); }
  }, [status]);
  // Joining another device (QR link): skip first-launch setup, the group's profile arrives with the first sync.
  const joining = hash.startsWith('#/join');
  if (status === 'unlocked' && loaded && !profile?.setupDoneAt && !joining) {
    return <Setup mode="first" onDone={() => { /* profile store update re-renders into the app */ }} />;
  }
  return <>{children}</>;
}
