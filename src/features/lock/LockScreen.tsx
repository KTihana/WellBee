import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LanguageToggle } from '../../components/layout/LanguageToggle';
import { useLock } from './lockStore.ts';
import { Keypad } from './Keypad.tsx';

export function useCountdown(until: number): number {
  const [, tick] = useState(0);
  useEffect(() => {
    if (until <= Date.now()) return;
    const id = setInterval(() => { tick((n) => n + 1); if (Date.now() >= until) clearInterval(id); }, 250);
    return () => clearInterval(id);
  }, [until]);
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

export function InsecureNotice() {
  const { t } = useTranslation();
  const url = `https://${location.hostname}:3443`;
  return (
    <section className="lock__card" data-testid="insecure">
      <h1>{t('lock.insecureTitle')}</h1>
      <p>{t('lock.insecureBody', { url })}</p>
      <p><a href={url}><strong>{url}</strong></a></p>
    </section>
  );
}

/** Two-step "choose a PIN" card (enter, repeat). Used for first-run setup and for turning "Ask for PIN" back on. */
/** `onSubmit` resolves to an error message to show (and restart the PIN entry), or nothing on success. */
export function PinSetupCard({ onSubmit, footer }: { onSubmit: (pin: string) => Promise<void | string>; footer?: ReactNode }) {
  const { t } = useTranslation();
  const [first, setFirst] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (first === null) { setFirst(value); setValue(''); setError(''); return; }
    if (value !== first) { setFirst(null); setValue(''); setError(t('lock.mismatch')); return; }
    setBusy(true);
    const failure = await onSubmit(value);
    setBusy(false);
    if (typeof failure === 'string') { setFirst(null); setValue(''); setError(failure); }
  };
  return (
    <section className="lock__card" data-testid="create-pin">
      <h1>{first === null ? t('lock.create') : t('lock.confirm')}</h1>
      <p>{first === null ? t('lock.createHint') : t('lock.confirmHint')}</p>
      <p className="lock__error" role="alert">{busy && footer ? t('lock.working') : error}</p>
      <Keypad value={value} onChange={setValue} onSubmit={submit} disabled={busy} />
      {footer ?? <p className="lock__small">{busy ? t('lock.working') : t('lock.noRecover')}</p>}
    </section>
  );
}

function CreatePin() {
  const createPin = useLock((s) => s.createPin);
  return <PinSetupCard onSubmit={createPin} />;
}

function Unlock() {
  const { t } = useTranslation();
  const { unlock, failures, lockedUntil } = useLock();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const wait = useCountdown(lockedUntil);

  const submit = async () => {
    setBusy(true);
    const r = await unlock(value);
    setBusy(false);
    setValue('');
    setWrong(r === 'wrong');
  };
  return (
    <section className="lock__card" data-testid="unlock">
      <h1>{t('lock.title')}</h1>
      <p>{t('lock.enter')}</p>
      <p className="lock__error" role="alert" data-testid="lock-error">
        {wait > 0 ? t('lock.wait', { seconds: wait }) : wrong ? t('lock.wrong') : ''}
        {failures > 0 && <span className="lock__small"> {t('lock.attemptsLeft', { count: failures })}</span>}
      </p>
      <Keypad value={value} onChange={setValue} onSubmit={submit} disabled={busy || wait > 0} />
    </section>
  );
}

/** Full-screen lock UI for every non-unlocked state. */
export function LockScreen() {
  const status = useLock((s) => s.status);
  return (
    <div className="lock">
      <div className="lock__lang"><LanguageToggle /></div>
      {status === 'insecure' && <InsecureNotice />}
      {status === 'setup' && <CreatePin />}
      {status === 'locked' && <Unlock />}
    </div>
  );
}
