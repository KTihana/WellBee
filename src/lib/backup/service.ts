import { isSampleMode } from '../sample/mode.ts';
import { exportBackup, importBackup, type BackupHeader } from '../db/backup.ts';
import { meta } from '../db/meta.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { hasBackupCode, loadBackupKey } from './key.ts';
import { backupFileName, isBackupDue } from './schedule.ts';
import { applyRetention, DownloadTarget, FsAccessTarget, fsAccessSupported, type BackupTarget, type Permission } from './target.ts';

/** Backup bookkeeping. Lives in the encrypted `kv` store (not part of backups). */
export interface BackupEntry { file: string; at: string; size: number; savedTo: string; }
export interface BackupState {
  lastSuccessAt?: string;
  lastError?: string;
  /** Include DNA genotypes (default true: a backup should restore everything). */
  includeDna: boolean;
  /** Folder name for the status line (FS Access), if any. */
  folderName?: string;
  history: BackupEntry[];
  /** User skipped the backup step in setup; drives the gentle reminder card. */
  skippedAt?: string;
  /** Download fallback: a manual backup is due (banner shown). */
  reminder?: boolean;
  /** One-time calm tips already shown in Settings > Backup (storage not kept, Safari Home Screen). */
  tipsDone?: { persist?: boolean; home?: boolean };
}

const KEY = 'wellbee-backup-state';
const HISTORY_MAX = 20;
export const defaultState = (): BackupState => ({ includeDna: true, history: [] });

export async function loadState(): Promise<BackupState> {
  const row = await repos.kv.get(KEY);
  try { return { ...defaultState(), ...(row ? (JSON.parse(row.value) as Partial<BackupState>) : {}) }; } catch { return defaultState(); }
}
export async function saveState(patch: Partial<BackupState>): Promise<BackupState> {
  const next = { ...(await loadState()), ...patch };
  await repos.kv.put({ id: KEY, value: JSON.stringify(next) });
  return next;
}

/** The target to use now: stored folder when FS Access exists, otherwise the download fallback. */
export async function resolveTarget(): Promise<BackupTarget> {
  if (fsAccessSupported()) {
    const h = await meta.getBackupDir();
    if (h) return new FsAccessTarget(h as ConstructorParameters<typeof FsAccessTarget>[0]);
  }
  return new DownloadTarget();
}

export class NoBackupCodeError extends Error { constructor() { super('No backup code set'); this.name = 'NoBackupCodeError'; } }

/** Make one backup now, write it, apply retention, record it. Throws on failure (and records lastError). */
export async function runBackup(target: BackupTarget, now: Date = new Date()): Promise<BackupEntry> {
  if (isSampleMode()) throw new Error('Sample data is never backed up'); // made-up data stays out of backups
  const material = await loadBackupKey();
  if (!material) throw new NoBackupCodeError();
  const st = await loadState();
  try {
    const bytes = await exportBackup(material, { includeDna: st.includeDna });
    const file = backupFileName(now);
    const { savedTo } = await target.write(file, bytes);
    if (target.kind !== 'download') { try { await applyRetention(target); } catch { /* retention is best effort */ } }
    const entry: BackupEntry = { file, at: now.toISOString(), size: bytes.length, savedTo };
    await saveState({ lastSuccessAt: entry.at, lastError: undefined, reminder: false, folderName: target.kind === 'fs-access' ? target.label : undefined,
      history: [entry, ...st.history.filter((h) => h.file !== file)].slice(0, HISTORY_MAX) });
    return entry;
  } catch (e) {
    await saveState({ lastError: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

export type ScheduledResult = 'ran' | 'not-due' | 'no-code' | 'needs-permission' | 'reminder' | 'failed';

/**
 * Called on unlock and on focus. Silent targets: run when 7+ days have passed. Download fallback: only set the reminder flag
 * (a download needs the user). If the folder permission was revoked it reports 'needs-permission' (the UI asks once on a gesture).
 */
export async function runScheduled(deps: { now?: Date; target?: BackupTarget } = {}): Promise<{ result: ScheduledResult; entry?: BackupEntry }> {
  if (isSampleMode()) return { result: 'not-due' };
  if (!session.isUnlocked()) return { result: 'not-due' };
  const now = deps.now ?? new Date();
  const st = await loadState();
  if (!isBackupDue(st.lastSuccessAt, now)) return { result: 'not-due' };
  if (!(await hasBackupCode())) return { result: 'no-code' };
  const target = deps.target ?? (await resolveTarget());
  if (!target.silent) { if (!st.reminder) await saveState({ reminder: true }); return { result: 'reminder' }; }
  const perm: Permission = await target.permission(false);
  if (perm !== 'granted') return { result: 'needs-permission' };
  try { return { result: 'ran', entry: await runBackup(target, now) }; } catch { return { result: 'failed' }; }
}

/** Restore: accepts an optional code (defaults to built-in/candidate codes). Replaces all data. */
export function restoreBackup(bytes: Uint8Array, code: string = ''): Promise<BackupHeader> {
  return importBackup(bytes, code, 'replace');
}
