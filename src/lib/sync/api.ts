import type { SealedB64 } from './pairing.ts';
import type { WireEntry } from './records.ts';
import { CapacitorHttp } from '@capacitor/core';
import { getHomeServer, isNative, syncBase } from '../native/homeServer.ts';

/** Thin typed client for server/sync.js. Web: same origin (no CORS / CSP changes). APK: the home server over native HTTP, which honours the app's network security config (the Mac's self-signed certificate is trusted there and nowhere else). Never logs bodies. */
export class ApiError extends Error { constructor(readonly status: number, readonly reason?: string) { super(`sync api ${status}`); this.name = 'ApiError'; } }
export interface Auth { gid: string; did: string; token: string; }
export interface DeviceRow { id: string; label: SealedB64 | null; createdAt: number; lastSeen: number; self: boolean; }
export interface PullPage { entries: (WireEntry & { seq: number; dev: string })[]; cursor: number; more: boolean; head: number; }

async function call<T>(method: string, path: string, auth: Auth | null, body?: unknown): Promise<T> {
  const headers = { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(auth ? { Authorization: `Bearer ${auth.gid}.${auth.did}.${auth.token}` } : {}) };
  if (isNative()) {
    // Native HTTP (not the WebView's fetch): certificate trust comes from res/xml/network_security_config.xml. Short connect timeout: away from home it fails fast.
    const res = await CapacitorHttp.request({ url: `${syncBase(true, getHomeServer())}${path}`, method, headers, data: body, responseType: 'json', connectTimeout: 6000, readTimeout: 30000 });
    if (res.status < 200 || res.status > 299) throw new ApiError(res.status, (res.data as { reason?: string } | null)?.reason);
    return res.data as T;
  }
  const res = await fetch(`${syncBase(false, '')}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (!res.ok) throw new ApiError(res.status, await res.json().then((j: { reason?: string }) => j.reason, () => undefined));
  return (await res.json()) as T;
}

export const api = {
  createGroup: () => call<Auth>('POST', '/group', null, {}),
  devices: (a: Auth) => call<{ devices: DeviceRow[] }>('GET', '/devices', a),
  setLabel: (a: Auth, label: SealedB64) => call<{ ok: true }>('PUT', '/device', a, { label }),
  removeDevice: (a: Auth, id: string) => call<{ ok: true }>('DELETE', `/device/${encodeURIComponent(id)}`, a),
  createPair: (a: Auth, offers: { pid: string; blob: SealedB64 }[]) => call<{ expiresAt: number }>('POST', '/pair', a, { offers }),
  lan: (a: Auth) => call<{ hosts: string[] }>('GET', '/lan', a),
  claim: (pid: string) => call<Auth & { blob: SealedB64 }>('POST', '/claim', null, { pid }),
  push: (a: Auth, entries: WireEntry[]) => call<{ accepted: number; rejected: string[]; why?: Record<string, 'invalid' | 'clock' | 'size' | 'cap'>; now?: number; seq: number }>('POST', '/push', a, { entries }),
  pull: (a: Auth, since: number) => call<PullPage>('GET', `/pull?since=${since}&limit=100`, a),
};
