import { create } from 'zustand';
import { meta } from '../../lib/db/meta.ts';
import { hasBackupCode } from '../../lib/backup/key.ts';
import { loadState, resolveTarget, defaultState, type BackupState } from '../../lib/backup/service.ts';
import type { Permission, TargetKind } from '../../lib/backup/target.ts';
import { session } from '../../lib/db/session.ts';

interface BackupStore {
  loaded: boolean;
  state: BackupState;
  hasCode: boolean;
  hasFolder: boolean;
  kind: TargetKind;
  label: string;
  permission: Permission;
  refresh: () => Promise<void>;
  reset: () => void;
}

export const useBackup = create<BackupStore>()((set) => ({
  loaded: false, state: defaultState(), hasCode: false, hasFolder: false, kind: 'download', label: '', permission: 'granted',
  async refresh() {
    if (!session.isUnlocked()) return;
    const [state, hasCode, dir, target] = await Promise.all([loadState(), hasBackupCode(), meta.getBackupDir(), resolveTarget()]);
    const permission = await target.permission(false).catch(() => 'denied' as Permission);
    set({ loaded: true, state, hasCode, hasFolder: !!dir, kind: target.kind, label: target.label, permission });
  },
  reset: () => set({ loaded: false, state: defaultState(), hasCode: false, hasFolder: false }),
}));
