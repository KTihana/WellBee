import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Card } from '../../components/ui';
import { isBackupDue } from '../../lib/backup/schedule.ts';
import { useSync } from '../../lib/sync/engine.ts';
import { useProfile } from '../setup/profileStore.ts';
import { useBackup } from './store.ts';
import './strings.ts';

const WEEK = 7 * 86_400_000;

/**
 * Gentle reminder card (Today). Appears only when backups are not working by themselves and no paired device holds a copy:
 *  - setup was skipped / no code yet, and a week has passed since setup;
 *  - download-only browsers whose weekly backup is due;
 *  - the folder permission was revoked.
 */
export function BackupReminder() {
  const { t } = useTranslation();
  const bk = useBackup();
  const profile = useProfile((s) => s.profile);
  useEffect(() => { void useBackup.getState().refresh(); }, []);
  const paired = useSync((s) => s.phase !== 'off' && s.phase !== 'removed' && s.phase !== 'reset'); // another device holds a copy: that is the backup
  if (!bk.loaded || paired) return null;
  const since = Date.parse(profile?.setupDoneAt ?? bk.state.skippedAt ?? '') || Date.now();
  const weekPassed = Date.now() - since >= WEEK;
  const unset = !bk.hasCode && weekPassed;
  const dueFallback = bk.hasCode && bk.kind === 'download' && weekPassed && isBackupDue(bk.state.lastSuccessAt, new Date());
  const revoked = bk.hasCode && bk.hasFolder && bk.permission !== 'granted';
  if (!unset && !dueFallback && !revoked) return null;
  return (
    <Card className="span-2 bk-reminder" data-testid="backup-reminder">
      <div className="ui-card__title">{t('backup.reminderTitle')}</div>
      <p className="ui-muted">{unset ? t('backup.reminderSetup') : revoked ? t('backup.needsPermission') : t('backup.reminderText')}</p>
      <Link className="ui-btn ui-btn--primary" to="/settings/settings#backup">{t('backup.reminderBtn')}</Link>
    </Card>
  );
}
