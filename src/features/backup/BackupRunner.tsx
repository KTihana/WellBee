import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { requestPersistence } from '../../lib/backup/persist.ts';
import { runScheduled } from '../../lib/backup/service.ts';
import './strings.ts';
import './backup.css';
import { useBackup } from './store.ts';

/**
 * Mounted once while unlocked. On unlock and on app focus it runs the weekly backup if 7+ days have passed, then shows a small
 * "Backup saved" toast. Nothing else ever prompts: a revoked folder permission or a download-only browser just updates the
 * status card in Settings (and the reminder card on Today).
 */
export function BackupRunner() {
  const { t } = useTranslation();
  const [toast, setToast] = useState(false);
  const busy = useRef(false);
  useEffect(() => {
    let timer: number | undefined;
    const check = async () => {
      if (busy.current || document.hidden) return;
      busy.current = true;
      try {
        const r = await runScheduled();
        await useBackup.getState().refresh();
        if (r.result === 'ran') { setToast(true); window.clearTimeout(timer); timer = window.setTimeout(() => setToast(false), 3000); }
      } catch { /* status card shows errors */ } finally { busy.current = false; }
    };
    void requestPersistence(); // ask the browser once per unlock not to delete this data
    void check();
    const onVis = () => { if (!document.hidden) void check(); };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', onVis);
    return () => { window.clearTimeout(timer); window.removeEventListener('focus', check); document.removeEventListener('visibilitychange', onVis); };
  }, []);
  return <div className="backup-toast" role="status" aria-live="polite">{toast ? t('backup.saved') : ''}</div>;
}
