import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { TEST_KDF } from '../crypto/kdf.ts';
import { deleteDatabase } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { setBackupCode } from './key.ts';
import { backupFileName, backupsToDelete, isBackupDue, nextDueAt } from './schedule.ts';
import { loadState, runBackup, runScheduled, restoreBackup, saveState } from './service.ts';
import { applyRetention, type BackupFileInfo, type BackupTarget } from './target.ts';

class MemTarget implements BackupTarget {
  kind = 'fs-access' as const; label = 'Backups'; silent = true; perm: 'granted' | 'prompt' = 'granted';
  files = new Map<string, Uint8Array<ArrayBuffer>>();
  async permission() { return this.perm; }
  async write(n: string, b: Uint8Array<ArrayBuffer>) { this.files.set(n, b); return { savedTo: this.label }; }
  async list(): Promise<BackupFileInfo[]> { return [...this.files.keys()].filter((n) => /^wellbee-backup-.*\.wbk$/.test(n)).map((name) => ({ name })); }
  async remove(n: string) { this.files.delete(n); }
}

const CODE = 'correct horse battery';

beforeEach(async () => {
  await deleteDatabase();
  session.unlock(await importAesKey(randomBytes(32)));
  await setBackupCode(CODE, TEST_KDF);
});

describe('schedule logic (fake clock)', () => {
  it('is due when never backed up and after exactly 7 days, not before', () => {
    const last = '2026-11-01T10:00:00.000Z';
    expect(isBackupDue(undefined, new Date(last))).toBe(true);
    expect(isBackupDue(last, new Date('2026-11-08T09:59:59.000Z'))).toBe(false);
    expect(isBackupDue(last, new Date('2026-11-08T10:00:00.000Z'))).toBe(true);
    expect(nextDueAt(last)?.toISOString()).toBe('2026-11-08T10:00:00.000Z');
  });

  it('runScheduled runs once, then waits a week (fake timers)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); // Date only: fake-indexeddb needs real timers
    try {
      const target = new MemTarget();
      vi.setSystemTime(new Date('2026-11-01T10:00:00Z'));
      expect((await runScheduled({ target })).result).toBe('ran');
      vi.setSystemTime(new Date('2026-11-05T10:00:00Z'));
      expect((await runScheduled({ target, now: new Date() })).result).toBe('not-due');
      vi.setSystemTime(new Date('2026-11-08T10:00:01Z'));
      const r = await runScheduled({ target, now: new Date() });
      expect(r.result).toBe('ran');
      expect([...target.files.keys()].sort()).toEqual(['wellbee-backup-2026-11-01.wbk', 'wellbee-backup-2026-11-08.wbk']);
    } finally { vi.useRealTimers(); }
  });

  it('reports needs-permission and no-code without writing; download targets only raise a reminder', async () => {
    const t = new MemTarget(); t.perm = 'prompt';
    expect((await runScheduled({ target: t })).result).toBe('needs-permission');
    expect(t.files.size).toBe(0);
    const d = new MemTarget(); (d as { silent: boolean }).silent = false;
    expect((await runScheduled({ target: d })).result).toBe('reminder');
    expect((await loadState()).reminder).toBe(true);
    await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32)));
    expect((await runScheduled({ target: new MemTarget() })).result).toBe('no-code');
  });
});

describe('retention', () => {
  it('keeps the newest 8 WellBee backups and never touches other files', async () => {
    const t = new MemTarget();
    for (let d = 1; d <= 12; d++) t.files.set(backupFileName(new Date(2026, 9, d)), new Uint8Array(1));
    t.files.set('holiday.jpg', new Uint8Array(1));
    t.files.set('wellbee-backup-notes.txt', new Uint8Array(1));
    const gone = await applyRetention(t);
    expect(gone).toHaveLength(4);
    const names = [...t.files.keys()];
    expect(names.filter((n) => n.endsWith('.wbk'))).toHaveLength(8);
    expect(names).toContain('holiday.jpg');
    expect(names).toContain('wellbee-backup-notes.txt');
    expect(names).not.toContain('wellbee-backup-2026-10-01.wbk');
    expect(backupsToDelete(['a.wbk', 'x'])).toEqual([]);
  });
});

describe('backup and restore', () => {
  it('round-trips data (including DNA by default) through the code alone', async () => {
    await repos.profile.setMain({ goals: ['skin'], bedTime: '23:00', wakeTime: '07:00', skinConcerns: [], equipment: [], diet: 'vegetarian', allergies: ['nuts'], dislikes: [], pregnancyMode: 'off', asked: {} });
    await repos.moodLog.put({ date: '2026-11-08', mood: 'calm', colour: '#aabbcc', tags: [], note: 'n1' });
    await repos.dnaGenotypes.setMain({ packing: 'wb-genotypes-v1', snpCount: 1, source: 'import', blobId: 'b1' });
    const t = new MemTarget();
    const entry = await runBackup(t, new Date('2026-11-08T08:00:00Z'));
    expect(entry.file).toBe('wellbee-backup-2026-11-08.wbk');
    expect((await loadState()).history).toHaveLength(1);
    const bytes = t.files.get(entry.file)!;
    expect(new TextDecoder().decode(bytes)).not.toContain('nuts');

    // new device: different DEK, empty DB, only the code
    await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32)));
    await repos.moodLog.put({ date: '2026-01-01', mood: 'old', colour: '#000000', tags: [] });
    await restoreBackup(bytes, CODE);
    expect((await repos.profile.getMain())?.allergies).toEqual(['nuts']);
    const moods = await repos.moodLog.all();
    expect(moods.map((m) => m.mood)).toEqual(['calm']); // replaced, not merged
    expect((await repos.dnaGenotypes.getMain())?.snpCount).toBe(1);
  });

  it('excludes DNA when the setting is off', async () => {
    await repos.dnaGenotypes.setMain({ packing: 'wb-genotypes-v1', snpCount: 1, source: 'import', blobId: 'b1' });
    await saveState({ includeDna: false });
    const t = new MemTarget();
    const e = await runBackup(t, new Date('2026-11-08T08:00:00Z'));
    await repos.dnaGenotypes.remove('main');
    await restoreBackup(t.files.get(e.file)!, CODE);
    expect(await repos.dnaGenotypes.getMain()).toBeUndefined();
  });

  it('a wrong backup code fails and leaves existing data untouched', async () => {
    await repos.moodLog.put({ date: '2026-11-08', mood: 'calm', colour: '#aabbcc', tags: [] });
    const t = new MemTarget();
    const e = await runBackup(t, new Date('2026-11-08T08:00:00Z'));
    await repos.moodLog.put({ date: '2026-11-09', mood: 'later', colour: '#aabbcc', tags: [] });
    await expect(restoreBackup(t.files.get(e.file)!, 'not the right code')).rejects.toThrow(/Wrong passphrase/);
    expect(await repos.moodLog.count()).toBe(2);
  });
});

import { restoreSummary } from './result.ts';
describe('restoreSummary', () => {
  it('is empty when nothing was skipped', () => {
    expect(restoreSummary()).toEqual({ skipped: 0, stores: [], records: 0 });
  });
  it('counts unknown stores and unreadable records together', () => {
    expect(restoreSummary({ stores: ['a', 'b'], records: 3 })).toEqual({ skipped: 5, stores: ['a', 'b'], records: 3 });
  });
});
