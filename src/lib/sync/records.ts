import { fromBase64, fromUtf8, randomBytes, toBase64, utf8 } from '../crypto/bytes.ts';

/** Sync key material: one 256-bit secret per group, split by HKDF into an AES-GCM key (records) and an HMAC key (opaque record ids). */
export interface SyncKeys { enc: CryptoKey; mac: CryptoKey; }

export const newSyncKeyRaw = (): Uint8Array<ArrayBuffer> => randomBytes(32);

async function hkdf(raw: Uint8Array, info: string, usage: 'aes' | 'hmac'): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', raw as BufferSource, 'HKDF', false, ['deriveKey']);
  const params = { name: 'HKDF', hash: 'SHA-256', salt: utf8('wellbee:sync:v1') as BufferSource, info: utf8(info) as BufferSource };
  return usage === 'aes'
    ? crypto.subtle.deriveKey(params, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    : crypto.subtle.deriveKey(params, base, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']);
}
export async function deriveSyncKeys(raw: Uint8Array): Promise<SyncKeys> {
  return { enc: await hkdf(raw, 'enc', 'aes'), mac: await hkdf(raw, 'rid', 'hmac') };
}

/** Opaque record id the server sees: HMAC(store/id), 128 bits, base64url. Same on every device of the group. */
export async function recordId(keys: SyncKeys, store: string, id: string): Promise<string> {
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', keys.mac, utf8(`${store}/${id}`) as BufferSource));
  return toBase64(mac.subarray(0, 16)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Decrypted content of one synced record version. `t` = tombstone (deleted), `d` = entity JSON, `b` = base64 bytes for a blob. */
export interface Payload { s: string; i: string; v: number; t?: 1; d?: unknown; b?: string; }
export interface WireEntry { rid: string; hlc: string; iv: string; ct: string; }

const aad = (rid: string, hlc: string) => utf8(`wellbee:sync:rec:v1:${rid}:${hlc}`) as BufferSource;

export async function sealPayload(keys: SyncKeys, rid: string, hlc: string, p: Payload): Promise<WireEntry> {
  const iv = randomBytes(12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(rid, hlc) }, keys.enc, utf8(JSON.stringify(p)) as BufferSource));
  return { rid, hlc, iv: toBase64(iv), ct: toBase64(ct) };
}

/** Throws when the key is wrong or the entry was altered / moved to another record or version (AAD binds rid + hlc). */
export async function openPayload(keys: SyncKeys, e: WireEntry): Promise<Payload> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(e.iv) as BufferSource, additionalData: aad(e.rid, e.hlc) }, keys.enc, fromBase64(e.ct) as BufferSource);
  return JSON.parse(fromUtf8(new Uint8Array(pt))) as Payload;
}


/** Device labels (kind + browser) are sealed under the sync key too, so the server only stores opaque bytes. */
export async function sealLabel(keys: SyncKeys, deviceId: string, label: unknown): Promise<{ iv: string; ct: string }> {
  const iv = randomBytes(12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8(`wellbee:sync:label:v1:${deviceId}`) as BufferSource }, keys.enc, utf8(JSON.stringify(label)) as BufferSource));
  return { iv: toBase64(iv), ct: toBase64(ct) };
}
export async function openLabel<T>(keys: SyncKeys, deviceId: string, l: { iv: string; ct: string }): Promise<T | null> {
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(l.iv) as BufferSource, additionalData: utf8(`wellbee:sync:label:v1:${deviceId}`) as BufferSource }, keys.enc, fromBase64(l.ct) as BufferSource);
    return JSON.parse(fromUtf8(new Uint8Array(pt))) as T;
  } catch { return null; }
}
