import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDna } from '../../lib/dna/dnaStore.ts';
import { Keypad } from './Keypad.tsx';

/**
 * Shown once after unlock when a bundled DNA package exists that is not installed yet and the PIN just typed did not open it
 * (i.e. she chose a different provisioning PIN in `npm run dna:build`). Entering it installs the package into the encrypted DB.
 */
export function DnaProvisionPrompt() {
  const { t } = useTranslation();
  const status = useDna((s) => s.provision);
  const error = useDna((s) => s.error);
  const submit = useDna((s) => s.submitProvisioningPin);
  const skip = useDna((s) => s.skipProvisioning);
  const [value, setValue] = useState('');
  if (status !== 'needs-pin' && status !== 'wrong-pin' && status !== 'working' && status !== 'error') return null;
  const busy = status === 'working';
  return (
    <div className="dnaprov" role="dialog" aria-modal="true" aria-labelledby="dnaprov-title" data-testid="dna-provision">
      <section className="lock__card">
        <h1 id="dnaprov-title">{t('lock.dnaTitle')}</h1>
        <p>{t('lock.dnaBody')}</p>
        <p className="lock__error" role="alert">
          {status === 'wrong-pin' ? t('lock.dnaWrong') : status === 'error' ? `${t('lock.dnaError')} ${error ?? ''}` : ''}
        </p>
        {status !== 'error' && (
          <Keypad value={value} onChange={setValue} onSubmit={async () => { const v = value; setValue(''); await submit(v); }} disabled={busy} />
        )}
        <p className="lock__small">{busy ? t('lock.working') : t('lock.dnaLater')}</p>
        <button type="button" className="dnaprov__skip" onClick={skip} disabled={busy}>{t('lock.dnaSkip')}</button>
      </section>
    </div>
  );
}
