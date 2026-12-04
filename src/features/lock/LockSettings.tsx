import { useTranslation } from 'react-i18next';
import { Button, SwitchRow } from '../../components/ui';
import { ChangePinForm } from './ChangePinForm.tsx';
import { useLock } from './lockStore.ts';
import { useLockPrefs } from './lockPrefs.ts';

const MINUTES = [0, 1, 2, 5, 10, 30];
const GRACE = [0, 15, 30, 60, 300];

/** Everything lock-related for the Settings screen: lock now, auto-lock options, change PIN. */
export function LockSettings() {
  const { t } = useTranslation();
  const prefs = useLockPrefs();
  const lock = useLock((s) => s.lock);
  return (
    <div className="locksettings">
      <Button onClick={lock}>{t('lock.lockNow')}</Button>
      <h3>{t('lock.autoLock')}</h3>
      <label className="pinform__field">
        <span>{t('lock.inactivity')}</span>
        <select value={prefs.inactivityMinutes} onChange={(e) => prefs.set({ inactivityMinutes: Number(e.target.value) })}>
          {MINUTES.map((m) => <option key={m} value={m}>{m === 0 ? t('lock.never') : t('lock.minutes', { count: m })}</option>)}
        </select>
      </label>
      <SwitchRow label={t('lock.lockOnHidden')} on={prefs.lockOnHidden} onToggle={() => prefs.set({ lockOnHidden: !prefs.lockOnHidden })} />
      {prefs.lockOnHidden && (
        <label className="pinform__field">
          <span>{t('lock.grace')}</span>
          <select value={prefs.hiddenGraceSeconds} onChange={(e) => prefs.set({ hiddenGraceSeconds: Number(e.target.value) })}>
            {GRACE.map((s) => <option key={s} value={s}>{s === 0 ? t('lock.now') : t('lock.seconds', { count: s })}</option>)}
          </select>
        </label>
      )}
      <h3>{t('lock.changePin')}</h3>
      <ChangePinForm />
    </div>
  );
}
