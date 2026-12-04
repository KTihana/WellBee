import { useTranslation } from 'react-i18next';
import { SwitchRow } from '../../components/ui';
import { useLock } from './lockStore.ts';
import { openPinSetup } from './PinSetupSheet.tsx';
import { requestPinFor } from './protect.ts';
import './protectStrings.ts';

/** Settings switch "Ask for PIN". Off needs the current PIN once; on asks for a new one. Hidden where there is no encryption (plain http dev). */
export function PinSwitch() {
  const { t } = useTranslation();
  const askPin = useLock((s) => s.askPin);
  const status = useLock((s) => s.status);
  if (status !== 'unlocked') return null;
  const toggle = () => { if (askPin) void requestPinFor('turnOff', (pin) => useLock.getState().turnOffPin(pin)); else openPinSetup(); };
  return <SwitchRow label={t('lock.askPin')} on={askPin} onToggle={toggle} testId="ask-pin" />;
}
