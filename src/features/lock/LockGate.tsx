import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import './strings.ts';
import './lock.css';
import { LoadingScreen } from '../boot/LoadingScreen.tsx';
import { LockScreen } from './LockScreen.tsx';
import { PinProtectSheet } from './PinProtectSheet.tsx';
import { PinSetupSheet } from './PinSetupSheet.tsx';
import { useLock } from './lockStore.ts';
import { useAutoLock } from './useAutoLock.ts';

/**
 * Gate in front of the whole app. Children are NOT mounted while locked, so no component can read
 * decrypted data or hold it in state across a lock (locking unmounts the tree and drops the DEK).
 */
export function LockGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const status = useLock((s) => s.status);
  const askPin = useLock((s) => s.askPin);
  useEffect(() => { void useLock.getState().init(); }, []);
  useAutoLock(status === 'unlocked' && askPin); // PIN off: never auto-lock
  const [dismissed, setDismissed] = useState(false);
  if (status === 'unlocked') return <>{children}<PinProtectSheet /><PinSetupSheet /></>;
  // Dev only: do not block the app on plain http; production builds still require a secure context.
  if (status === 'insecure' && import.meta.env.DEV) {
    const url = `https://${location.hostname}:3443`;
    return (
      <>
        {!dismissed && (
          <div className="lock__devbanner" role="status">
            <span>{t('lock.devBanner')} <a href={url}>{url}</a></span>
            <button type="button" onClick={() => setDismissed(true)} aria-label={t('lock.dismiss')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" style={{ strokeWidth: 'var(--stroke-icon)' }} strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
            </button>
          </div>
        )}
        {children}
      </>
    );
  }
  if (status === 'loading') return <LoadingScreen />;
  return <LockScreen />;
}
