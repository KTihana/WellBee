import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { TEST_KDF } from '../crypto/kdf.ts';
import { blobs } from './blobs.ts';
import { exportBackup, importBackup } from './backup.ts';
import { deleteDatabase, getDb } from './database.ts';
import { LockedError, session } from './session.ts';
import { runMigrations } from './migrations.ts';
import { repos } from './repos.ts';

beforeEach(async () => {
  await deleteDatabase();
  session.unlock(await importAesKey(randomBytes(32)));
});

describe('encrypted repositories', () => {
  it('round-trips an entity and stores no plaintext content', async () => {
    const e = await repos.moodLog.put({ date: '2026-11-08', mood: 'anxious', colour: '#aabbcc', tags: [], note: 'secret-note-xyz' });
    expect((await repos.moodLog.get(e.id))?.note).toBe('secret-note-xyz');
    const raw = await (await getDb()).get('moodLog', e.id);
    expect(JSON.stringify(Array.from(raw.ct))).not.toContain('secret');
    expect(Object.keys(raw).sort()).toEqual(['ct', 'date', 'id', 'iv', 'updatedAt', 'v']); // nothing else plaintext
  });

  it('queries by plain date index', async () => {
    await repos.waterLog.put({ date: '2026-11-07', ml: 250 });
    await repos.waterLog.put({ date: '2026-11-08', ml: 300 });
    await repos.waterLog.put({ date: '2026-11-09', ml: 500 });
    expect((await repos.waterLog.byDateRange('2026-11-08', '2026-11-09')).map((x) => x.ml).sort()).toEqual([300, 500]);
  });

  it('sensitive stores have no plain date index', async () => {
    await expect(repos.cycleDays.byDate('2026-11-08')).rejects.toThrow(/no plain date index/);
    const row = await repos.cycleDays.put({ date: '2026-11-08', symptoms: ['cramps'] });
    expect(Object.keys(await (await getDb()).get('cycleDays', row.id))).not.toContain('date');
  });

  it('singleton settings, remove, count', async () => {
    await repos.settings.setMain({ language: 'hr', pregnancyMode: 'off' } as never);
    expect((await repos.settings.getMain())?.language).toBe('hr');
    const x = await repos.kv.put({ value: 'a' });
    await repos.kv.remove(x.id);
    expect(await repos.kv.count()).toBe(0);
  });

  it('is locked without a session and cannot decrypt with another key', async () => {
    const e = await repos.dreams.put({ date: '2026-11-08', text: 'x', lucid: true, tags: [] });
    session.lock();
    await expect(repos.dreams.get(e.id)).rejects.toBeInstanceOf(LockedError);
    session.unlock(await importAesKey(randomBytes(32)));
    await expect(repos.dreams.get(e.id)).rejects.toThrow();
  });

  it('binds ciphertext to its id (rows cannot be swapped)', async () => {
    const a = await repos.dreams.put({ date: '2026-11-08', text: 'a', lucid: false, tags: [] });
    const b = await repos.dreams.put({ date: '2026-11-08', text: 'b', lucid: false, tags: [] });
    const db = await getDb();
    const rowA = await db.get('dreams', a.id);
    await db.put('dreams', { ...(await db.get('dreams', b.id)), iv: rowA.iv, ct: rowA.ct });
    await expect(repos.dreams.get(b.id)).rejects.toThrow();
  });

  it('stores binary blobs encrypted', async () => {
    const id = await blobs.put(new Uint8Array([1, 2, 3, 4]));
    expect(Array.from((await blobs.get(id))!)).toEqual([1, 2, 3, 4]);
  });
});

describe('migrations', () => {
  it('upgrades old-version rows in place', async () => {
    const e = await repos.kv.put({ value: 'v1' });
    const steps = { 1: (r: Record<string, unknown>) => ({ ...r, value: `${r.value}+migrated` }) };
    expect(await runMigrations(steps, 2)).toBe(1);
    // version bump means the repo (still at SCHEMA_VERSION 1) cannot read it; check via the runner's idempotence
    expect(await runMigrations(steps, 2)).toBe(0);
    expect(e.id).toBeTruthy();
  });
});

describe('encrypted backup', () => {
  it('exports and restores with the passphrase; excludes DNA unless asked', async () => {
    await repos.foodLog.put({ date: '2026-11-08', meal: 'lunch', name: 'Lentils', nutrients: {}, kcal: 300, grams: 150, source: 'manual' });
    await repos.dnaProfile.setMain({ engineVersion: '1', markerDbVersion: '1', computedAt: 'x', profile: {} });
    const file = await exportBackup('correct horse', { kdf: TEST_KDF });
    expect(new TextDecoder().decode(file)).not.toContain('Lentils');
    await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32))); // restore into a fresh DEK (new device)
    await expect(importBackup(file, 'wrong', 'merge')).rejects.toThrow(/passphrase/);
    const h = await importBackup(file, 'correct horse', 'merge');
    expect(h.includesDna).toBe(false);
    expect((await repos.foodLog.all())[0].name).toBe('Lentils');
    expect(await repos.dnaProfile.count()).toBe(0);
  });
});

describe('plain http dev fallback (no WebCrypto)', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('saves and reads a calendar item without a data key instead of failing', async () => {
    session.lock();
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => webcrypto.getRandomValues(a) });
    const item = await repos.calendarItems.put({ title: 'Evening routine', type: 'custom', recurrence: { kind: 'weekdays', startDate: '2026-11-09', days: [1, 3, 5] } });
    expect((await repos.calendarItems.get(item.id))?.title).toBe('Evening routine');
    expect((await repos.calendarItems.all()).length).toBe(1);
  });
  it('still refuses to save when locked in a secure context', async () => {
    session.lock();
    await expect(repos.calendarItems.put({ title: 'x', type: 'custom', recurrence: { kind: 'once', startDate: '2026-11-09' } })).rejects.toBeInstanceOf(LockedError);
  });
});
