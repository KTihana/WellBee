import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error plain JS server module
import { createApkRouter, createSyncCors } from '../../../server/apk.js';
// @ts-expect-error express ships no types in this project
import express from 'express';

let server: { close: () => void; address: () => unknown }, base = '';
beforeAll(async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'wb-apk-'));
  writeFileSync(path.join(dir, 'wellbee.apk'), 'PK-fake-apk');
  writeFileSync(path.join(dir, 'secret.txt'), 'nope');
  const app = express();
  app.use('/api/sync', createSyncCors());
  app.use(createApkRouter({ apkFile: path.join(dir, 'wellbee.apk') }));
  app.use('/api/sync', (req: { method: string }, res: { json: (b: unknown) => void }) => res.json({ ok: true }));
  app.get('/other', (_req: unknown, res: { send: (b: string) => void }) => res.send('other'));
  await new Promise<void>((r) => { server = app.listen(0, '127.0.0.1', () => r()); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); });

describe('CORS for the Android app', () => {
  it('answers the preflight for https://localhost with Authorization allowed', async () => {
    const r = await fetch(`${base}/api/sync/push`, { method: 'OPTIONS', headers: { Origin: 'https://localhost', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' } });
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe('https://localhost');
    expect(r.headers.get('access-control-allow-headers')).toMatch(/Authorization/i);
    expect(r.headers.get('access-control-allow-methods')).toMatch(/POST/);
  });
  it('adds the origin header to real calls', async () => {
    const r = await fetch(`${base}/api/sync/pull`, { headers: { Origin: 'https://localhost' } });
    expect(r.headers.get('access-control-allow-origin')).toBe('https://localhost');
    expect(await r.json()).toEqual({ ok: true });
  });
  it('gives any other origin nothing', async () => {
    for (const o of ['https://evil.example', 'http://localhost', 'https://localhost.evil.example', 'null']) {
      const r = await fetch(`${base}/api/sync/pull`, { headers: { Origin: o } });
      expect(r.headers.get('access-control-allow-origin')).toBeNull();
    }
    const pre = await fetch(`${base}/api/sync/push`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' } });
    expect(pre.headers.get('access-control-allow-origin')).toBeNull();
  });
  it('is not applied outside /api/sync', async () => {
    const r = await fetch(`${base}/other`, { headers: { Origin: 'https://localhost' } });
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('APK download', () => {
  it('serves only the one file as an Android package', async () => {
    const r = await fetch(`${base}/wellbee.apk`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('application/vnd.android.package-archive');
    expect(await r.text()).toBe('PK-fake-apk');
    for (const p of ['/secret.txt', '/wellbee.apk/../secret.txt', '/wellbee.apk.bak']) expect((await fetch(base + p)).status).toBe(404);
  });
  it('answers 404 when no APK was built', async () => {
    const app = express(); app.use(createApkRouter({ apkFile: '/nonexistent/wellbee.apk' }));
    const s = await new Promise<{ close: () => void; address: () => unknown }>((r) => { const x = app.listen(0, '127.0.0.1', () => r(x)); });
    expect((await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/wellbee.apk`)).status).toBe(404); s.close();
  });
});
