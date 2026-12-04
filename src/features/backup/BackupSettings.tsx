import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { enGB } from 'date-fns/locale/en-GB';
import { hr } from 'date-fns/locale/hr';
import { Button, Card, Disclosure, ListRow, SwitchRow } from '../../components/ui';
import { nextDueAt, isBackupDue } from '../../lib/backup/schedule.ts';
import { fsAccessSupported } from '../../lib/backup/target.ts';
import { restoreSummary } from '../../lib/backup/result.ts';
import { resolveTarget, restoreBackup, runBackup, saveState } from '../../lib/backup/service.ts';
import { useSettings } from '../../store/settings';
import { useProfile } from '../setup/profileStore.ts';
import { FolderPicker } from './BackupParts.tsx';
import { useBackup } from './store.ts';
import '../sync/strings.ts';
import { isPaired, useSync } from '../../lib/sync/engine.ts';
import { isPersisted, isSafariLike, isStandalone, requestPersistence } from '../../lib/backup/persist.ts';
import './strings.ts';

const fmt = (iso?: string) => (iso ? format(new Date(iso), 'd MMM yyyy, HH:mm') : undefined);
const kb = (n: number) => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Settings > Backup: status, back up now, folder, code, DNA toggle, restore, history. */
export function BackupSettings() {
  const { t, i18n } = useTranslation();
  const bk = useBackup();
  const [panel, setPanel] = useState<'none' | 'folder' | 'restore'>('none');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState('');
  const [detail, setDetail] = useState<string[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [kept, setKept] = useState<boolean | undefined>(undefined);
  const sync = useSync();
  const paired = sync.phase !== 'off' && sync.phase !== 'removed' && sync.phase !== 'reset';
  useEffect(() => { void useBackup.getState().refresh(); void requestPersistence().then(() => isPersisted()).then(setKept); }, []);

  const { state } = bk;
  // One calm tip, once: the browser may delete the data (storage not kept) or Safari may after ~7 days away (not on the Home Screen).
  const tip = bk.loaded && !state.tipsDone?.persist && kept === false ? 'persist'
    : bk.loaded && !state.tipsDone?.home && isSafariLike() && !isStandalone() ? 'home' : null;
  const dismissTip = async () => { if (!tip) return; await saveState({ tipsDone: { ...state.tipsDone, [tip]: true } }); await useBackup.getState().refresh(); };
  const next = nextDueAt(state.lastSuccessAt);
  const due = isBackupDue(state.lastSuccessAt, new Date());

  const now = async () => {
    setBusy(true); setMsg('');
    try {
      const target = await resolveTarget();
      if (target.kind === 'fs-access' && (await target.permission(true)) !== 'granted') { setMsg(t('backup.needsPermission')); return; }
      const e = await runBackup(target);
      setMsg(t('backup.saved') + (target.kind === 'download' ? ` · ${e.file}` : ''));
    } catch (e) { setMsg(t('backup.failed', { error: e instanceof Error ? e.message : String(e) })); }
    finally { setBusy(false); await useBackup.getState().refresh(); }
  };

  const folderValue = bk.hasFolder ? bk.label : fsAccessSupported() ? t('backup.notSet') : t('backup.downloads');
  const needsAccess = bk.hasFolder && bk.permission !== 'granted';

  return (
    <Card className="span-2 backup" id="backup">
      <div className="ui-card__title">{t('backup.title')}</div>
      <p className="bk-status" data-testid="backup-status">{state.lastSuccessAt ? (Date.now() - new Date(state.lastSuccessAt).getTime() < 60_000 ? t('backup.justNow') : t('backup.doneAgo', { when: formatDistanceToNowStrict(new Date(state.lastSuccessAt), { addSuffix: true, locale: i18n.language === 'hr' ? hr : enGB }) })) : t('backup.notYet')}</p>
      {tip && (
        <div className="bk-note" role="note" data-testid="backup-tip">
          <p className="ui-muted">{t(tip === 'persist' ? 'backup.tipPersist' : 'backup.tipHome')}</p>
          <div className="bk-actions"><Button onClick={dismissTip}>{t('backup.tipOk')}</Button></div>
        </div>
      )}
      {needsAccess && <p className="bk-warn" role="status">{t('backup.needsPermission')}</p>}
      {msg && <p className="ui-muted" role="status">{msg}</p>}
      <div className="bk-actions">
        <Button variant="primary" onClick={now} disabled={busy}>{busy ? t('backup.working') : needsAccess ? t('backup.grant') : t('backup.backupNow')}</Button>
        <Disclosure open={more} onToggle={() => setMore(!more)}>{more ? t('backup.less') : t('backup.more')}</Disclosure>
      </div>

      {more && (
        <div id="backup-more" className="bk-more">
          <div className="bk-block">
            <ListRow label={t('backup.last')} value={fmt(state.lastSuccessAt) ?? t('backup.never')} />
            <ListRow label={t('backup.next')} value={due ? t('backup.nextNow') : fmt(next?.toISOString())?.split(',')[0]} />
            <ListRow label={t('backup.folder')} value={folderValue} />
            <ListRow label={t('backup.otherDevice')} value={paired ? (sync.lastSyncAt ? t('backup.otherDeviceYes', { when: fmt(new Date(sync.lastSyncAt).toISOString()) }) : t('backup.otherDeviceWaiting')) : t('backup.none')} />
            <ListRow label={t('backup.storageKept')} value={kept === undefined ? '-' : kept ? t('backup.yes') : t('backup.no')} />
          </div>
          <p className="ui-muted">{t('backup.intro')}</p>
          <FolderPicker />
          <div className="bk-actions">
            <Button onClick={() => setPanel(panel === 'restore' ? 'none' : 'restore')}>{t('backup.restore')}</Button>
          </div>
          {panel === 'restore' && <RestorePanel onDone={(m, d = []) => { setPanel('none'); setRestoreMsg(m); setDetail(d); setDetailOpen(false); }} />}
          {panel !== 'restore' && restoreMsg && (
            <div className="bk-result">
              <p className="ui-muted" role="status">{restoreMsg}</p>
              {detail.length > 0 && (
                <>
                  <div className="bk-actions"><Disclosure open={detailOpen} onToggle={() => setDetailOpen(!detailOpen)}>{t('backup.details')}</Disclosure></div>
                  {detailOpen && detail.map((d) => <p key={d} className="ui-muted">{d}</p>)}
                </>
              )}
            </div>
          )}
          <SwitchRow label={t('backup.includeDna')} on={state.includeDna}
            onToggle={async () => { await saveState({ includeDna: !state.includeDna }); await useBackup.getState().refresh(); }} />
          <p className="ui-muted">{t('backup.includeDnaNote')}</p>
          <div className="ui-card__title">{t('backup.history')}</div>
          {state.history.length === 0 ? <p className="ui-muted">{t('backup.historyEmpty')}</p> : (
            <ul className="bk-history">
              {state.history.map((h) => (
                <li key={h.file + h.at}><span>{h.file}</span><span className="ui-muted">{fmt(h.at)} · {kb(h.size)} · {h.savedTo === 'Downloads' ? t('backup.downloads') : h.savedTo}</span></li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

function RestorePanel({ onDone }: { onDone: (msg: string, details?: string[]) => void }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!file) return;
    setBusy(true); setErr('');
    try {
      const header = await restoreBackup(new Uint8Array(await file.arrayBuffer()));
      await useProfile.getState().load();
      const p = useProfile.getState().profile;
      if (p) useSettings.getState().setPregnancy(p.pregnancyMode);
      await useBackup.getState().refresh();
      const r = restoreSummary(header.skipped);
      onDone(r.skipped ? t('backup.restoredSkipped', { count: r.skipped }) : t('backup.restored'), [
        ...(r.stores.length ? [t('backup.detailStores', { names: r.stores.join(', ') })] : []),
        ...(r.records ? [t('backup.detailRecords', { count: r.records })] : []),
      ]);
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      setErr(/Wrong passphrase/.test(m) ? t('backup.restoreWrong') : /Not a WellBee/.test(m) ? t('backup.restoreBad') : m);
    } finally { setBusy(false); }
  };
  return (
    <div className="bk-form">
      <p className="ui-muted">{t('backup.restoreHint')}</p>
      <input ref={input} type="file" accept=".wbk" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      <Button onClick={() => input.current?.click()}>{t('backup.chooseFile')}</Button>
      {file && <p className="ui-muted">{t('backup.file', { name: file.name })}</p>}
      {file && (
        <>
          <p className="bk-warn" role="alert">{t('backup.restoreWarn')}</p>
          {isPaired() && <p className="bk-warn" role="note">{t('sync.restoreNote')}</p>}
          <SwitchRow label={t('backup.restoreConfirm')} on={sure} onToggle={() => setSure(!sure)} />
          <Button variant="primary" disabled={!sure || busy} onClick={go}>{busy ? t('backup.working') : t('backup.restoreGo')}</Button>
        </>
      )}
      <p className="bk-error" role="alert">{err}</p>
      <Button onClick={() => onDone('')}>{t('backup.cancel')}</Button>
    </div>
  );
}
