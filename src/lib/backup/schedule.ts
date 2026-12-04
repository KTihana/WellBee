/** Weekly schedule logic. Pure, so tests can drive it with a fake clock. */
export const BACKUP_INTERVAL_DAYS = 7;
export const BACKUP_KEEP = 8;
const DAY_MS = 86_400_000;

/** Due when never backed up, or 7 or more days have passed since the last SUCCESSFUL backup. */
export function isBackupDue(lastSuccessIso: string | undefined, now: Date, intervalDays = BACKUP_INTERVAL_DAYS): boolean {
  if (!lastSuccessIso) return true;
  const last = Date.parse(lastSuccessIso);
  if (Number.isNaN(last)) return true;
  return now.getTime() - last >= intervalDays * DAY_MS;
}

/** When the next backup becomes due (undefined = now / never backed up). */
export function nextDueAt(lastSuccessIso: string | undefined, intervalDays = BACKUP_INTERVAL_DAYS): Date | undefined {
  if (!lastSuccessIso) return undefined;
  const last = Date.parse(lastSuccessIso);
  return Number.isNaN(last) ? undefined : new Date(last + intervalDays * DAY_MS);
}

/** Only these names are ever listed, counted or deleted by retention. */
export const BACKUP_NAME_RE = /^wellbee-backup-(\d{4})-(\d{2})-(\d{2})\.wbk$/;
export const isBackupFileName = (name: string) => BACKUP_NAME_RE.test(name);

export function backupFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `wellbee-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.wbk`;
}

/** Names to delete so only the newest `keep` WellBee backups remain. Other files are never returned. */
export function backupsToDelete(names: string[], keep = BACKUP_KEEP): string[] {
  return names.filter(isBackupFileName).sort().reverse().slice(keep);
}
