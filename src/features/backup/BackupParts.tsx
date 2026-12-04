import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui';
import { setBackupCode, validateBackupCode } from '../../lib/backup/key.ts';
import { resolveTarget, runBackup } from '../../lib/backup/service.ts';
import { fsAccessSupported, FsAccessTarget, pickDirectory } from '../../lib/backup/target.ts';
import { meta } from '../../lib/db/meta.ts';
import { useBackup } from './store.ts';
import './strings.ts';
import './backup.css';

/** Backup code state shared by the setup step (saved with Next/Finish) and the Settings form (own Save button). */
export interface CodeDraft { a: string; b: string }
export const emptyCode: CodeDraft = { a: '', b: '' };

/** Returns an i18n key for what is wrong, or null when empty (nothing typed) or valid. */
export function codeProblem(c: CodeDraft): 'backup.codeShort' | 'backup.codeMismatch' | null {
  if (!c.a && !c.b) return null;
  if (validateBackupCode(c.a) !== 'ok') return 'backup.codeShort';
  return c.a !== c.b ? 'backup.codeMismatch' : null;
}

/** Save the typed code if there is one. true = fine to continue (saved, or nothing typed); false = problem (shown inline). */
export async function commitCode(c: CodeDraft): Promise<boolean> {
  if (!c.a && !c.b) return true;
  if (codeProblem(c)) return false;
  await setBackupCode(c.a);
  await useBackup.getState().refresh();
  return true;
}

/** Two code fields, a one-line warning and an inline error. No buttons: the caller decides when to save. */
export function CodeFields({ value, onChange, error }: { value: CodeDraft; onChange: (c: CodeDraft) => void; error?: string }) {
  const { t } = useTranslation();
  return (
    <div className="bk-form">
      <p className="bk-warn" role="note">{t('backup.codeWarn')}</p>
      <label className="bk-field"><span>{t('backup.code')}</span>
        <input type="password" autoComplete="new-password" className="ui-input" value={value.a} onChange={(e) => onChange({ ...value, a: e.target.value })} /></label>
      <label className="bk-field"><span>{t('backup.code2')}</span>
        <input type="password" autoComplete="new-password" className="ui-input" value={value.b} onChange={(e) => onChange({ ...value, b: e.target.value })} /></label>
      <p className="bk-error" role="alert">{error}</p>
    </div>
  );
}

/** Settings: backup code form with its own Save button. */
export function BackupCodeForm({ onSaved }: { onSaved?: () => void }) {
  const { t } = useTranslation();
  const [code, setCode] = useState(emptyCode);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const p = codeProblem(code);
    if (p || !code.a) { setErr(t(p ?? 'backup.codeShort')); return; }
    setBusy(true); setErr('');
    try { await commitCode(code); setCode(emptyCode); onSaved?.(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  return (
    <div className="bk-form">
      <CodeFields value={code} onChange={setCode} error={err} />
      <Button variant="primary" disabled={busy || !code.a} onClick={save}>{busy ? t('backup.working') : t('backup.codeSave')}</Button>
    </div>
  );
}

/** Pick the backup folder once (File System Access). Falls back to an explanation where it is not supported. */
export function FolderPicker({ label }: { label?: string }) {
  const { t } = useTranslation();
  const bk = useBackup();
  const supported = fsAccessSupported();
  if (!supported) {
    return (
      <div className="bk-note">
        <div className="ui-card__title">{t('backup.fallbackTitle')}</div>
        <p className="ui-muted">{t('backup.fallbackText')}</p>
      </div>
    );
  }
  const pick = async () => {
    const h = await pickDirectory();
    if (!h) return;
    await meta.setBackupDir(h);
    await useBackup.getState().refresh();
  };
  return (
    <div className="bk-form">
      {bk.hasFolder && <p className="bk-ok">{t('backup.folderPicked', { name: bk.label })}</p>}
      <Button onClick={pick}>{label ?? (bk.hasFolder ? t('backup.changeFolder') : t('backup.pickFolder'))}</Button>
    </div>
  );
}

/** First backup right after setup (silent targets only; a download would surprise). Returns true if one was written. */
export async function firstBackupIfSilent(): Promise<boolean> {
  const target = await resolveTarget();
  if (!(target instanceof FsAccessTarget) || (await target.permission(false)) !== 'granted') return false;
  await runBackup(target);
  await useBackup.getState().refresh();
  return true;
}
