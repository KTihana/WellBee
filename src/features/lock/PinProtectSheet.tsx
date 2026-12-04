import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLock } from './lockStore.ts';
import { useCountdown } from './LockScreen.tsx';
import { Keypad } from './Keypad.tsx';
import { answerProtection, cancelProtection, useProtect } from './protect.ts';
import './protectStrings.ts';

/** The one PIN sheet for protected actions: same card, keypad, wording and attempt limits as the lock screen. Mounted once (LockGate). */
export function PinProtectSheet() {
  const { t } = useTranslation();
  const open = useProtect((s) => s.open);
  const reason = useProtect((s) => s.reason);
  const { failures, lockedUntil } = useLock();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [failed, setFailed] = useState(false);
  const wait = useCountdown(lockedUntil);
  useEffect(() => { if (open) { setValue(''); setWrong(false); setFailed(false); } }, [open]);
  useEffect(() => cancelProtection, []); // locking unmounts the app: never leave an action waiting
  if (!open) return null;
  const submit = async () => {
    setBusy(true);
    const r = await answerProtection(value);
    setBusy(false);
    setValue('');
    setWrong(r === 'wrong');
    setFailed(r === 'failed' || r === 'stale');
  };
  return (
    <div className="dnaprov" role="dialog" aria-modal="true" aria-labelledby="protect-title" data-testid="pin-protect">
      <section className="lock__card">
        <h1 id="protect-title">{t(`lock.protect${{ add: 'Add', replace: 'Replace', remove: 'Remove', turnOff: 'TurnOff' }[reason]}`)}</h1>
        <p>{t('lock.protectBody')}</p>
        <p className="lock__error" role="alert" data-testid="protect-error">
          {busy ? t('lock.working') : wait > 0 ? t('lock.wait', { seconds: wait }) : failed ? t('lock.saveFailed') : wrong ? t('lock.wrong') : ''}
          {failures > 0 && <span className="lock__small"> {t('lock.attemptsLeft', { count: failures })}</span>}
        </p>
        <Keypad value={value} onChange={setValue} onSubmit={submit} disabled={busy || wait > 0} />
        <button type="button" className="dnaprov__skip" onClick={cancelProtection} disabled={busy}>{t('lock.cancel')}</button>
      </section>
    </div>
  );
}
