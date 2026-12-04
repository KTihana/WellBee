import { describe, expect, it } from 'vitest';
import { DecryptError, open, openJson, seal, sealJson, importAesKey } from './aead.ts';
import { randomBytes, toBase64, fromBase64, utf8 } from './bytes.ts';
import { deriveKekBytes, TEST_KDF, DEFAULT_KDF } from './kdf.ts';
import { backoffMs, changePin, createLock, unlockWithPin, validatePin, WrongPinError } from './lock.ts';
import { buildPackage, decryptPayload, parsePackage, unwrapPackageKey, unwrapPackageKeyWithDek, wrapPackageKeyWithDek } from './package.ts';

describe('key derivation', () => {
  it('is deterministic for the same secret + salt and differs otherwise', async () => {
    const salt = randomBytes(16);
    const p = { ...TEST_KDF, salt: toBase64(salt) };
    const a = await deriveKekBytes('123456', p, salt);
    const b = await deriveKekBytes('123456', p, salt);
    const c = await deriveKekBytes('123457', p, salt);
    const d = await deriveKekBytes('123456', p, randomBytes(16));
    expect(a).toHaveLength(32);
    expect(toBase64(a)).toBe(toBase64(b));
    expect(toBase64(a)).not.toBe(toBase64(c));
    expect(toBase64(a)).not.toBe(toBase64(d));
  });
  it('production parameters stay in a sane range', () => {
    expect(DEFAULT_KDF.m).toBeGreaterThanOrEqual(19456);
    expect(DEFAULT_KDF.t).toBeGreaterThanOrEqual(2);
  });
});

describe('AES-GCM', () => {
  it('round-trips bytes and JSON, and uses a fresh IV each time', async () => {
    const key = await importAesKey(randomBytes(32));
    const s1 = await sealJson(key, { a: 1, b: 'čšž' }, 'ctx');
    const s2 = await sealJson(key, { a: 1, b: 'čšž' }, 'ctx');
    expect(toBase64(s1.iv)).not.toBe(toBase64(s2.iv));
    expect(await openJson(key, s1, 'ctx')).toEqual({ a: 1, b: 'čšž' });
    expect(new TextDecoder().decode(await open(key, await seal(key, utf8('hi'), 'x'), 'x'))).toBe('hi');
  });
  it('rejects wrong key, wrong AAD and tampered ciphertext', async () => {
    const key = await importAesKey(randomBytes(32));
    const s = await seal(key, utf8('secret'), 'ctx');
    await expect(open(await importAesKey(randomBytes(32)), s, 'ctx')).rejects.toBeInstanceOf(DecryptError);
    await expect(open(key, s, 'other')).rejects.toBeInstanceOf(DecryptError);
    const bad = { iv: s.iv, ct: s.ct.slice() };
    bad.ct[0] ^= 1;
    await expect(open(key, bad, 'ctx')).rejects.toBeInstanceOf(DecryptError);
  });
});

describe('lock: wrap / unwrap / change PIN', () => {
  it('validates PINs (6 to 12 digits)', () => {
    expect(validatePin('12345')).toBe('too-short');
    expect(validatePin('123456')).toBe('ok');
    expect(validatePin('1234567890123')).toBe('too-long');
    expect(validatePin('12345a')).toBe('not-digits');
  });

  it('unwraps the same DEK with the right PIN', async () => {
    const { record, dek } = await createLock('482913', TEST_KDF);
    const again = await unlockWithPin(record, '482913');
    const probe = await seal(dek, utf8('x'), 'a');
    expect(new TextDecoder().decode(await open(again, probe, 'a'))).toBe('x');
    expect(record.slots[0].type).toBe('pin');
  });

  it('rejects a wrong PIN', async () => {
    const { record } = await createLock('482913', TEST_KDF);
    await expect(unlockWithPin(record, '482914')).rejects.toBeInstanceOf(WrongPinError);
  });

  it('changes the PIN without changing the DEK; old PIN stops working', async () => {
    const { record, dek } = await createLock('482913', TEST_KDF);
    const sealed = await seal(dek, utf8('data'), 'rec');
    const next = await changePin(record, '482913', '7788990', TEST_KDF);
    expect(next.slots[0]).not.toEqual(record.slots[0]);
    await expect(unlockWithPin(next, '482913')).rejects.toBeInstanceOf(WrongPinError);
    const dek2 = await unlockWithPin(next, '7788990');
    expect(new TextDecoder().decode(await open(dek2, sealed, 'rec'))).toBe('data'); // old ciphertext still opens
  });

  it('refuses to change PIN with a wrong old PIN or invalid new PIN', async () => {
    const { record } = await createLock('482913', TEST_KDF);
    await expect(changePin(record, '000000', '7788990', TEST_KDF)).rejects.toBeInstanceOf(WrongPinError);
    await expect(changePin(record, '482913', '12', TEST_KDF)).rejects.toThrow();
  });

  it('keeps a future biometric slot through a PIN change', async () => {
    const { record } = await createLock('482913', TEST_KDF);
    const bio = { type: 'biometric' as const, keystoreAlias: 'wb', wrapped: { iv: 'a', ct: 'b' } };
    const next = await changePin({ ...record, slots: [...record.slots, bio] }, '482913', '7788990', TEST_KDF);
    expect(next.slots).toHaveLength(2);
    expect(next.slots[1]).toEqual(bio);
  });

  it('backoff grows and caps', () => {
    expect(backoffMs(0)).toBe(0);
    expect(backoffMs(2)).toBe(0);
    expect(backoffMs(3)).toBe(5000);
    expect(backoffMs(4)).toBeGreaterThan(backoffMs(3));
    expect(backoffMs(50)).toBe(900_000);
  });
});

describe('DNA package', () => {
  it('builds, parses and decrypts; package key re-wraps under the DEK', async () => {
    const payload = randomBytes(1000);
    const { bytes } = await buildPackage(payload, { encoding: 'wb-genotypes-v1', snpCount: 100, builtAt: 'now' }, '246810', TEST_KDF);
    const pkg = parsePackage(bytes);
    await expect(unwrapPackageKey(pkg, '000000')).rejects.toBeInstanceOf(DecryptError);
    const pkBytes = await unwrapPackageKey(pkg, '246810');
    const dek = await importAesKey(randomBytes(32));
    const wrapped = await wrapPackageKeyWithDek(dek, pkBytes);
    const pk = await unwrapPackageKeyWithDek(dek, wrapped);
    expect(toBase64(await decryptPayload(pkg, pk))).toBe(toBase64(payload));
  });
  it('detects a tampered header', async () => {
    const { bytes } = await buildPackage(randomBytes(64), { encoding: 'wb-genotypes-v1', snpCount: 1, builtAt: 'now' }, '246810', TEST_KDF);
    const pkg = parsePackage(bytes);
    const pk = await importAesKey(await unwrapPackageKey(pkg, '246810'), false, ['decrypt']);
    const tampered = { ...pkg, headerBytes: utf8(new TextDecoder().decode(pkg.headerBytes).replace('"snpCount":1', '"snpCount":2')) };
    await expect(decryptPayload(tampered, pk)).rejects.toThrow();
  });
  it('base64 helpers round-trip', () => {
    const b = new Uint8Array(100000).map((_, i) => i % 251);
    expect(fromBase64(toBase64(b))).toEqual(b);
  });
});
