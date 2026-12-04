import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui';
import { changePin } from './lockStore.ts';
import { MAX_PIN_LENGTH } from '../../lib/crypto/lock.ts';

/** Drop-in "Change PIN" form for Settings. Verifies the old PIN, re-wraps the data key; no data is re-encrypted. */
export function ChangePinForm() {
  const { t } = useTranslation();
  const [oldPin, setOld] = useState('');
  const [n1, setN1] = useState('');
  const [n2, setN2] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const field = (label: string, v: string, set: (s: string) => void, name: string) => (
    <label className="pinform__field">
      <span>{label}</span>
      <input type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={MAX_PIN_LENGTH}
        name={name} value={v} onChange={(e) => set(e.target.value.replace(/\D/g, ''))} />
    </label>
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (n1 !== n2) { setMsg({ ok: false, text: t('lock.mismatch') }); return; }
    setBusy(true);
    const r = await changePin(oldPin, n1);
    setBusy(false);
    if (r === 'ok') { setOld(''); setN1(''); setN2(''); setMsg({ ok: true, text: t('lock.changed') }); }
    else setMsg({ ok: false, text: r === 'wrong-old' ? t('lock.wrongOld') : r === 'invalid-new' ? t('lock.invalidNew') : t('lock.wait', { seconds: 5 }) });
  };

  return (
    <form className="pinform" onSubmit={submit}>
      {field(t('lock.oldPin'), oldPin, setOld, 'old-pin')}
      {field(t('lock.newPin'), n1, setN1, 'new-pin')}
      {field(t('lock.newPin2'), n2, setN2, 'new-pin-2')}
      <Button type="submit" variant="primary" disabled={busy || !oldPin || !n1 || !n2}>{busy ? t('lock.working') : t('lock.save')}</Button>
      {msg && <p role="status" className={msg.ok ? 'pinform__ok' : 'lock__error'}>{msg.text}</p>}
    </form>
  );
}
