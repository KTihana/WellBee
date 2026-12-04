import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { PinSetupCard } from './LockScreen.tsx';
import { useLock } from './lockStore.ts';
import './protectStrings.ts';

/** Turning "Ask for PIN" back on: the same two-step PIN card as first-run setup, in the same overlay the PIN check uses. Mounted once (LockGate). */
const useSetup = create<{ open: boolean }>()(() => ({ open: false }));
export const openPinSetup = () => useSetup.setState({ open: true });

export function PinSetupSheet() {
  const { t } = useTranslation();
  const open = useSetup((s) => s.open);
  if (!open) return null;
  const close = () => useSetup.setState({ open: false });
  return (
    <div className="dnaprov" role="dialog" aria-modal="true" data-testid="pin-setup">
      <PinSetupCard
        onSubmit={async (pin) => {
          const r = await useLock.getState().turnOnPin(pin);
          if (r === 'ok') close(); else return t('lock.saveFailed');
        }}
        footer={<button type="button" className="dnaprov__skip" onClick={close}>{t('lock.cancel')}</button>} />
    </div>
  );
}
