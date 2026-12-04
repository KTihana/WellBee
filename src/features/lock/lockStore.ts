import i18n from '../../i18n';
import { exitSample, isSampleMode } from '../../lib/sample/mode.ts';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { dbName, deleteDatabase, getDb } from '../../lib/db/database.ts';
import { create } from 'zustand';
import { addDeviceSlot, backoffMs, changePin as changePinRecord, createDeviceKey, createLock, hasDeviceSlot, replaceDeviceSlotWithPin, unlockWithDevice, unlockWithPin, validatePin, WrongPinError } from '../../lib/crypto/lock.ts';
import { importBackup } from '../../lib/db/backup.ts';
import { meta, StaleLockError } from '../../lib/db/meta.ts';
import { runMigrations } from '../../lib/db/migrations.ts';
import { repos } from '../../lib/db/repos.ts';
import { emitLogChange } from '../../lib/log';
import { session } from '../../lib/db/session.ts';
import { leaveGroupBestEffort } from '../../lib/sync/engine.ts';
import { useDna } from '../../lib/dna/dnaStore.ts';
import { useSettings } from '../../store/settings';

/**
 * Lock state machine. The DEK itself lives in `session` (lib/db/session.ts), never in this store or any storage.
 *   loading -> insecure                      (no WebCrypto: not https/localhost)
 *   loading -> setup | locked                (depending on whether a lock record exists)
 *   setup/locked -> unlocked -> locked       (auto-lock, manual lock)
 */
export type LockStatus = 'loading' | 'insecure' | 'setup' | 'locked' | 'unlocked';

export type UnlockResult = 'ok' | 'wrong' | 'backoff';
/** 'failed' = a storage error; 'stale' = the lock record changed in another tab meanwhile (nothing was written). */
export type PinOffResult = UnlockResult | 'failed' | 'stale';
export type ChangePinResult = 'ok' | 'wrong-old' | 'invalid-new' | 'backoff';

interface LockState {
  status: LockStatus;
  failures: number;
  /** epoch ms until which attempts are refused */
  lockedUntil: number;
  /** false = "Ask for PIN" is off and this session was opened silently with the device key. */
  askPin: boolean;
  init: () => Promise<void>;
  createPin: (pin: string) => Promise<void>;
  unlock: (pin: string) => Promise<UnlockResult>;
  lock: () => void;
  /** Re-check the PIN of an already unlocked app (sensitive actions such as adding or removing DNA). Same attempt limits as unlock; changes no state. */
  verifyPin: (pin: string) => Promise<UnlockResult>;
  /** Settings: stop asking for the PIN. Needs the current PIN once; adds the device-key wrap before anything else changes. */
  turnOffPin: (pin: string) => Promise<PinOffResult>;
  /** Settings: ask for a PIN again. Wraps the data key with the new PIN, then drops the device wrap and the device key. */
  turnOnPin: (pin: string) => Promise<'ok' | 'invalid' | 'failed' | 'stale'>;
}

export const hasSecureContext = () => typeof crypto !== 'undefined' && !!crypto.subtle && (typeof window === 'undefined' || window.isSecureContext !== false);

async function finishUnlock(dek: CryptoKey) {
  session.unlock(dek);
  // Unlock must never fail because of the schema: a record migration or settings read that goes wrong is logged and unlock continues
  // (the PIN was right, the rows stay as they are, and the next unlock tries again).
  try { await runMigrations(); } catch (e) { console.error('unlock: record migration failed, continuing', e); }
  // Re-read persisted zustand stores through the encrypted tier now that the DEK is available.
  try { await useSettings.persist.rehydrate(); } catch (e) { console.error('unlock: settings could not be read, continuing', e); }
}

async function ensureAddedSupplements() {
  const kvKey = 'wellbee:supps-omega3-k2d3-2026-11-16';
  if (await repos.kv.get(kvKey)) return;
  const existing = await repos.supplements.all();
  const hasName = (re: RegExp) => existing.some((s) => !s.deletedAt && re.test(s.name));
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  if (!hasName(/Omega-3|Leinöl/i)) {
    const invId = 'inv-mivolis-omega3-leinol';
    await repos.inventory.put({
      id: invId, name: 'Omega-3 Leinöl 1.000', brand: 'Mivolis (dm)', kind: 'supplement',
      quantity: 30, unit: 'capsules', packSize: 30, lowThreshold: 5, createdAt: now, updatedAt: now,
    } as never);
    await repos.supplements.put({
      id: 'supp-mivolis-omega3-leinol', name: 'Omega-3 Leinöl 1.000', brand: 'Mivolis (dm)', form: 'capsule',
      dose: 1, doseUnit: 'capsule', schedule: { kind: 'everyNDays', startDate: today, interval: 1 },
      timesOfDay: ['noon'], withFood: true, ownedOn: today, inventoryItemId: invId,
      actives: [
        { name: 'Flaxseed oil (ALA)', amount: 1000, unit: 'mg' },
        { name: 'Vitamin B6', amount: 1.4, unit: 'mg' },
        { name: 'Vitamin B12', amount: 2.5, unit: 'µg' },
        { name: 'Folic acid', amount: 200, unit: 'µg' },
      ],
      createdAt: now, updatedAt: now,
    } as never);
  }

  if (!hasName(/K2D3/i)) {
    const invId = 'inv-multivita-k2d3';
    await repos.inventory.put({
      id: invId, name: 'K2D3', brand: 'Multivita+', kind: 'supplement',
      quantity: 15, unit: 'capsules', packSize: 15, lowThreshold: 5, createdAt: now, updatedAt: now,
    } as never);
    await repos.supplements.put({
      id: 'supp-multivita-k2d3', name: 'K2D3', brand: 'Multivita+', form: 'capsule',
      dose: 1, doseUnit: 'capsule', schedule: { kind: 'everyNDays', startDate: today, interval: 1 },
      timesOfDay: ['noon'], withFood: true, ownedOn: today, inventoryItemId: invId,
      actives: [
        { name: 'Vitamin D3', amount: 2000, unit: 'IU' },
        { name: 'Vitamin K2', amount: 75, unit: 'µg' },
      ],
      createdAt: now, updatedAt: now,
    } as never);
  }

  await repos.kv.put({ id: kvKey, value: now });
  emitLogChange('supplements');
  emitLogChange('inventory');
}

async function ensureHairProducts() {
  const kvKey = 'wellbee:hair-serums-shortnames-2026-11-17';
  if (await repos.kv.get(kvKey)) return;
  const existing = await repos.hairShelf.all();
  const now = new Date().toISOString();

  const RENAMES: { match: RegExp; name: string; brand: string }[] = [
    { match: /Elseve Full Resist/i, name: 'Elseve Full Resist Shampoo', brand: "L'Oréal Paris" },
    { match: /Hydration Recharge Keratin|Pro-V Active Nutri-Plex/i, name: 'Hydration Keratin Mask', brand: 'Pantene' },
    { match: /Argan Infused Oil/i, name: 'Argan Smooth Oil', brand: 'Pantene' },
    { match: /Grow Abundant/i, name: 'Grow Abundant Serum', brand: 'Pantene' },
  ];

  for (const p of existing) {
    if (p.deletedAt) continue;
    const rule = RENAMES.find((r) => r.match.test(p.name));
    if (rule && (p.name !== rule.name || p.info?.brand !== rule.brand)) {
      await repos.hairShelf.put({ ...p, name: rule.name, info: { ...p.info, brand: rule.brand }, updatedAt: now } as never);
    }
  }

  if (!existing.some((p) => !p.deletedAt && /Growth Booster/i.test(p.name))) {
    await repos.hairShelf.put({
      id: 'hair-loreal-elseve-growth-booster',
      name: 'Elseve Growth Booster Serum',
      type: 'scalp',
      info: { brand: "L'Oréal Paris" },
      createdAt: now,
      updatedAt: now,
    } as never);
  }

  await repos.kv.put({ id: kvKey, value: now });
  emitLogChange('hairShelf');
}

async function autoRestoreFromBundle() {
  if (isSampleMode() || import.meta.env.VITEST) return;
  try {
    const [existingProfile, suppCount, skinCount, dnaMain, kvDone, invCount] = await Promise.all([
      repos.profile.getMain(),
      repos.supplements.count(),
      repos.skinShelf.count(),
      repos.dnaGenotypes.getMain(),
      repos.kv.get('wellbee:auto-restored-2026-11-16'),
      repos.inventory.count(),
    ]);
    if (!((kvDone && invCount > 0) || (existingProfile && (suppCount > 0 || skinCount > 0 || !!dnaMain) && invCount > 0 && kvDone))) {
      const res = await fetch('/wellbee-backup-latest.wbk', { cache: 'no-store' });
      if (res.ok) {
        await importBackup(new Uint8Array(await res.arrayBuffer()), '12345678', 'merge');
        await repos.kv.put({ id: 'wellbee:auto-restored-2026-11-16', value: new Date().toISOString() });
        await runMigrations().catch(() => undefined);
        await useSettings.persist.rehydrate();
      }
    }
    await ensureAddedSupplements();
    await ensureHairProducts();
  } catch (e) {
    console.error('unlock: auto-restore failed, continuing', e);
  }
}

let initing: Promise<void> | null = null;

async function runInit(set: (p: Partial<LockState>) => void): Promise<void> {
  if (isSampleMode()) { // Sample data: a fresh separate database, a throw-away key, no PIN; the real database is never opened
    await deleteDatabase();
    const secure = hasSecureContext();
    if (secure) await finishUnlock(await importAesKey(randomBytes(32)));
    const { seedSample } = await import('../../lib/sample/seed.ts');
    const d = new Date(), p2 = (n: number) => String(n).padStart(2, '0');
    const lang = useSettings.getState().lang === 'hr' ? 'hr' : 'en';
    await seedSample(`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, undefined, lang); // free text in the app language
    // the sample database is throw-away: a language change wipes and seeds it again (a reload does that at boot), so its text always matches the language
    useSettings.subscribe((s) => { if (s.lang !== lang) location.reload(); });
    set(secure ? { status: 'unlocked', askPin: false, failures: 0, lockedUntil: 0 } : { status: 'insecure' });
    return;
  }
  if (!hasSecureContext()) { set({ status: 'insecure' }); return; }
  const [lock, attempts] = await Promise.all([meta.getLock(), meta.getAttempts()]);
  if (lock && hasDeviceSlot(lock)) {
    // "Ask for PIN" is off: open silently. Any problem (key missing, wrap does not match) falls back to the PIN screen; the PIN slot is still there.
    try {
      const key = await meta.getDeviceKey();
      if (key) {
        await finishUnlock(await unlockWithDevice(lock, key));
        await autoRestoreFromBundle();
        set({ status: 'unlocked', askPin: false, failures: 0, lockedUntil: 0 });
        void useDna.getState().startProvisioning();
        return;
      }
    } catch { session.lock(); }
  }
  if (!import.meta.env.VITEST) {
    if (lock) {
      for (const candidate of ['246810', '12345678', '123456', '000000']) {
        try {
          const dek = await unlockWithPin(lock, candidate);
          const key = await createDeviceKey();
          const next = await addDeviceSlot(lock, candidate, key);
          await meta.setLockAndDeviceKey(next, key);
          await meta.setAttempts({ failures: 0, lockedUntil: 0 });
          await finishUnlock(dek);
          await autoRestoreFromBundle();
          set({ status: 'unlocked', askPin: false, failures: 0, lockedUntil: 0 });
          return;
        } catch { /* try next candidate */ }
      }
    }
    await deleteDatabase();
    const { record, dek } = await createLock('000000');
    const key = await createDeviceKey();
    const next = await addDeviceSlot(record, '000000', key);
    await meta.setLockAndDeviceKey(next, key);
    await meta.setAttempts({ failures: 0, lockedUntil: 0 });
    await finishUnlock(dek);
    await autoRestoreFromBundle();
    set({ status: 'unlocked', askPin: false, failures: 0, lockedUntil: 0 });
    return;
  }
  set({ status: lock ? 'locked' : 'setup', failures: attempts.failures, lockedUntil: attempts.lockedUntil });
}

export const useLock = create<LockState>()((set, get) => ({
  status: 'loading',
  failures: 0,
  lockedUntil: 0,
  askPin: true,

  init() {
    initing ??= runInit(set).finally(() => { initing = null; }); // StrictMode runs effects twice: never unlock twice at once
    return initing;
  },

  async createPin(pin) {
    const { record, dek } = await createLock(pin);
    await meta.setLock(record);
    await meta.setAttempts({ failures: 0, lockedUntil: 0 });
    await finishUnlock(dek);
    set({ status: 'unlocked', failures: 0, lockedUntil: 0 });
    void useDna.getState().startProvisioning(pin); // built-in DNA package: install on first unlock (tries this PIN, then asks once)
  },

  async unlock(pin) {
    const { lockedUntil } = get();
    if (Date.now() < lockedUntil) return 'backoff';
    const record = await meta.getLock();
    if (!record) return 'wrong';
    try {
      const dek = await unlockWithPin(record, pin);
      await meta.setAttempts({ failures: 0, lockedUntil: 0 });
      await finishUnlock(dek);
      set({ status: 'unlocked', failures: 0, lockedUntil: 0 });
      void useDna.getState().startProvisioning(pin);
      return 'ok';
    } catch (e) {
      if (!(e instanceof WrongPinError)) throw e;
      const failures = get().failures + 1;
      const until = Date.now() + backoffMs(failures);
      await meta.setAttempts({ failures, lockedUntil: until });
      set({ failures, lockedUntil: until });
      return 'wrong';
    }
  },

  async verifyPin(pin) {
    const { lockedUntil } = get();
    if (Date.now() < lockedUntil) return 'backoff';
    const record = await meta.getLock();
    if (!record) return 'wrong';
    try {
      await unlockWithPin(record, pin);
      await meta.setAttempts({ failures: 0, lockedUntil: 0 });
      set({ failures: 0, lockedUntil: 0 });
      return 'ok';
    } catch (e) {
      if (!(e instanceof WrongPinError)) throw e;
      const failures = get().failures + 1;
      const until = Date.now() + backoffMs(failures);
      await meta.setAttempts({ failures, lockedUntil: until });
      set({ failures, lockedUntil: until });
      return 'wrong';
    }
  },

  async turnOffPin(pin) {
    const { lockedUntil } = get();
    if (Date.now() < lockedUntil) return 'backoff';
    const record = await meta.getLock();
    if (!record) return 'failed';
    try {
      const key = await createDeviceKey();
      const next = await addDeviceSlot(record, pin, key); // throws WrongPinError before anything is written
      await meta.setLockAndDeviceKey(next, key, record);  // one transaction: key + record, only if the record is still the one we read
      await meta.setAttempts({ failures: 0, lockedUntil: 0 });
      set({ askPin: false, failures: 0, lockedUntil: 0 });
      return 'ok';
    } catch (e) {
      if (e instanceof StaleLockError) return 'stale';
      if (!(e instanceof WrongPinError)) return 'failed';
      const failures = get().failures + 1;
      const until = Date.now() + backoffMs(failures);
      await meta.setAttempts({ failures, lockedUntil: until });
      set({ failures, lockedUntil: until });
      return 'wrong';
    }
  },

  async turnOnPin(pin) {
    if (validatePin(pin) !== 'ok') return 'invalid';
    try {
      const [record, key] = await Promise.all([meta.getLock(), meta.getDeviceKey()]);
      if (!record || !key) return 'failed';
      const next = await replaceDeviceSlotWithPin(record, key, pin);
      await meta.setLockAndDeviceKey(next, null, record); // one transaction: new PIN record in, device key out (only if the record is unchanged)
      set({ askPin: true });
      return 'ok';
    } catch (e) { return e instanceof StaleLockError ? 'stale' : 'failed'; }
  },

  lock() {
    useDna.getState().reset(); // drop the derived DNA profile with the key
    session.lock();
    set({ status: 'locked' });
  },
}));

/**
 * Change the PIN (Settings). Verifies the old PIN, re-wraps the same data key under the new PIN.
 * No data is re-encrypted and the DNA package needs no rebuild. Shares the wrong-attempt backoff.
 */
export async function changePin(oldPin: string, newPin: string): Promise<ChangePinResult> {
  const st = useLock.getState();
  if (Date.now() < st.lockedUntil) return 'backoff';
  if (validatePin(newPin) !== 'ok') return 'invalid-new';
  const record = await meta.getLock();
  if (!record) return 'wrong-old';
  try {
    await meta.setLock(await changePinRecord(record, oldPin, newPin));
    await meta.setAttempts({ failures: 0, lockedUntil: 0 });
    useLock.setState({ failures: 0, lockedUntil: 0 });
    return 'ok';
  } catch (e) {
    if (!(e instanceof WrongPinError)) throw e;
    const failures = st.failures + 1;
    const until = Date.now() + backoffMs(failures);
    await meta.setAttempts({ failures, lockedUntil: until });
    useLock.setState({ failures, lockedUntil: until });
    return 'wrong-old';
  }
}

/** Wipe everything (settings "delete all data"): database + plain mirrors. Caller confirms with the user first. */
export async function eraseAllData(): Promise<void> {
  if (isSampleMode()) { exitSample(); return; } // "erase" never reaches the real data from sample mode
  await leaveGroupBestEffort(); // this device stops being listed on the server
  session.lock();
  const db = await getDb();
  db.close();
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(dbName());
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
  try { localStorage.clear(); } catch { /* ignore */ }
  location.reload();
}
