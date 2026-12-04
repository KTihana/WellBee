import { open, seal, importAesKey, DecryptError, type Sealed } from './aead.ts';
import { fromBase64, randomBytes, toBase64, wipe } from './bytes.ts';
import { DEFAULT_KDF, deriveKekBytes, type KdfParams } from './kdf.ts';

/**
 * Key hierarchy
 *   PIN --Argon2id(salt)--> KEK  --AES-GCM unwrap--> DEK (random 256-bit) --AES-GCM--> every record / blob / DNA package key
 *
 * The DEK never changes, so a PIN change only re-wraps 32 bytes. LockRecord is stored in plain
 * (it is ciphertext + public KDF parameters). `slots` is an array so a biometric slot can be added
 * later without a format change.
 */

export const MIN_PIN_LENGTH = 6;
export const MAX_PIN_LENGTH = 12;
export const LOCK_FORMAT = 1;
const WRAP_AAD = 'wellbee:dek-wrap:v1';
const DEVICE_AAD = 'wellbee:dek-wrap:device:v1';

export interface PinSlot { type: 'pin'; kdf: KdfParams; wrapped: B64Sealed; }

/**
 * FUTURE (Capacitor + Android Keystore): the DEK is wrapped by a hardware-backed key that needs
 * fingerprint auth (setUserAuthenticationRequired). `wrapped` holds that ciphertext; `keystoreAlias`
 * names the Keystore key. Not implemented: see BiometricProvider below.
 */
export interface BiometricSlot { type: 'biometric'; keystoreAlias: string; wrapped: B64Sealed; }

/**
 * "Ask for PIN" is off: the DEK is also wrapped by a non-extractable AES-GCM device key that lives in IndexedDB (`keys/deviceKey`,
 * a CryptoKey: its bytes can never be read back by script). The PIN slot is kept as the fallback if the device key goes missing.
 */
export interface DeviceSlot { type: 'device'; wrapped: B64Sealed; }

export type LockSlot = PinSlot | BiometricSlot | DeviceSlot;

export interface B64Sealed { iv: string; ct: string; }

export interface LockRecord {
  format: typeof LOCK_FORMAT;
  createdAt: string;
  slots: LockSlot[];
}

/** Contract for the future native plugin. Implementations release/store the DEK bytes via the Keystore. */
export interface BiometricProvider {
  isAvailable(): Promise<boolean>;
  /** Wrap `dek` with a Keystore key; returns the slot to store. */
  enroll(dek: Uint8Array): Promise<BiometricSlot>;
  /** Prompt for fingerprint and return the DEK bytes. */
  unlock(slot: BiometricSlot): Promise<Uint8Array>;
}

export class WrongPinError extends Error {
  constructor() { super('Wrong PIN'); this.name = 'WrongPinError'; }
}

export function validatePin(pin: string): 'ok' | 'too-short' | 'too-long' | 'not-digits' {
  if (!/^\d+$/.test(pin)) return 'not-digits';
  if (pin.length < MIN_PIN_LENGTH) return 'too-short';
  if (pin.length > MAX_PIN_LENGTH) return 'too-long';
  return 'ok';
}

const pack = (s: Sealed): B64Sealed => ({ iv: toBase64(s.iv), ct: toBase64(s.ct) });
const unpack = (s: B64Sealed): Sealed => ({ iv: fromBase64(s.iv), ct: fromBase64(s.ct) });

async function wrapWithPin(dekBytes: Uint8Array, pin: string, base: Omit<KdfParams, 'salt'>): Promise<PinSlot> {
  const salt = randomBytes(16);
  const kdf: KdfParams = { ...base, salt: toBase64(salt) };
  const kek = await deriveKekBytes(pin, kdf, salt);
  const key = await importAesKey(kek);
  wipe(kek);
  return { type: 'pin', kdf, wrapped: pack(await seal(key, dekBytes, WRAP_AAD)) };
}

async function unwrapWithPin(slot: PinSlot, pin: string): Promise<Uint8Array<ArrayBuffer>> {
  const kek = await deriveKekBytes(pin, slot.kdf, fromBase64(slot.kdf.salt));
  const key = await importAesKey(kek);
  wipe(kek);
  try {
    return await open(key, unpack(slot.wrapped), WRAP_AAD);
  } catch (e) {
    if (e instanceof DecryptError) throw new WrongPinError();
    throw e;
  }
}

const pinSlot = (rec: LockRecord): PinSlot => {
  const s = rec.slots.find((x): x is PinSlot => x.type === 'pin');
  if (!s) throw new Error('No PIN slot in lock record');
  return s;
};

/** Import raw DEK bytes as a non-extractable data key (the only form that lives in memory) and wipe the bytes. */
export async function dekToKey(dekBytes: Uint8Array): Promise<CryptoKey> {
  const key = await importAesKey(dekBytes, false);
  wipe(dekBytes);
  return key;
}

/** First run: generate the DEK and wrap it with the new PIN. */
export async function createLock(pin: string, kdf: Omit<KdfParams, 'salt'> = DEFAULT_KDF): Promise<{ record: LockRecord; dek: CryptoKey }> {
  if (validatePin(pin) !== 'ok') throw new Error('Invalid PIN');
  const dekBytes = randomBytes(32);
  const slot = await wrapWithPin(dekBytes, pin, kdf);
  const record: LockRecord = { format: LOCK_FORMAT, createdAt: new Date().toISOString(), slots: [slot] };
  return { record, dek: await dekToKey(dekBytes) };
}

/** Throws WrongPinError on a wrong PIN. */
export async function unlockWithPin(record: LockRecord, pin: string): Promise<CryptoKey> {
  return dekToKey(await unwrapWithPin(pinSlot(record), pin));
}

/** Verify the old PIN, re-wrap the same DEK under a new salt + new PIN. Data and DNA package are untouched. Other slots are kept. */
export async function changePin(record: LockRecord, oldPin: string, newPin: string, kdf: Omit<KdfParams, 'salt'> = DEFAULT_KDF): Promise<LockRecord> {
  if (validatePin(newPin) !== 'ok') throw new Error('Invalid PIN');
  const dekBytes = await unwrapWithPin(pinSlot(record), oldPin);
  const slot = await wrapWithPin(dekBytes, newPin, kdf);
  wipe(dekBytes);
  return { ...record, slots: record.slots.map((s) => (s.type === 'pin' ? slot : s)) };
}

/** Wrong-attempt backoff schedule in ms for the Nth consecutive failure (1-based). */
export function backoffMs(failures: number): number {
  const steps = [0, 0, 0, 5_000, 15_000, 30_000, 60_000, 300_000];
  return failures <= 0 ? 0 : failures < steps.length ? steps[failures] : 900_000;
}

export const hasDeviceSlot = (rec: LockRecord): boolean => rec.slots.some((s) => s.type === 'device');

/** A fresh non-extractable device key. Only ever used to wrap / unwrap the DEK. */
export function createDeviceKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * Turn "Ask for PIN" off: verify the PIN (throws WrongPinError), wrap the same DEK with `deviceKey` and ADD a device slot
 * (the PIN slot stays). Round-trip checked before returning, so the caller can persist it without risk.
 */
export async function addDeviceSlot(record: LockRecord, pin: string, deviceKey: CryptoKey): Promise<LockRecord> {
  const dekBytes = await unwrapWithPin(pinSlot(record), pin);
  try {
    const slot: DeviceSlot = { type: 'device', wrapped: pack(await seal(deviceKey, dekBytes, DEVICE_AAD)) };
    const check = await open(deviceKey, unpack(slot.wrapped), DEVICE_AAD);
    const same = sameBytes(check, dekBytes);
    wipe(check);
    if (!same) throw new Error('Device wrap check failed');
    return { ...record, slots: [...record.slots.filter((s) => s.type !== 'device'), slot] };
  } finally { wipe(dekBytes); }
}

/** Silent unlock for "Ask for PIN" off. Throws DecryptError when the key does not match the record. */
export async function unlockWithDevice(record: LockRecord, deviceKey: CryptoKey): Promise<CryptoKey> {
  const slot = record.slots.find((s): s is DeviceSlot => s.type === 'device');
  if (!slot) throw new Error('No device slot in lock record');
  return dekToKey(await open(deviceKey, unpack(slot.wrapped), DEVICE_AAD));
}

/**
 * Turn "Ask for PIN" back on: unwrap the DEK with the device key, wrap it with the NEW PIN (fresh salt), check that the new PIN
 * opens it, and return a record without the device slot. The caller persists it and deletes the device key in one transaction.
 */
export async function replaceDeviceSlotWithPin(record: LockRecord, deviceKey: CryptoKey, pin: string, kdf: Omit<KdfParams, 'salt'> = DEFAULT_KDF): Promise<LockRecord> {
  if (validatePin(pin) !== 'ok') throw new Error('Invalid PIN');
  const slot = record.slots.find((s): s is DeviceSlot => s.type === 'device');
  if (!slot) throw new Error('No device slot in lock record');
  const dekBytes = await open(deviceKey, unpack(slot.wrapped), DEVICE_AAD);
  try {
    const pinS = await wrapWithPin(dekBytes, pin, kdf);
    const check = await unwrapWithPin(pinS, pin);
    const same = sameBytes(check, dekBytes);
    wipe(check);
    if (!same) throw new Error('PIN wrap check failed');
    return { ...record, slots: [...record.slots.filter((s) => s.type === 'biometric'), pinS] };
  } finally { wipe(dekBytes); }
}
