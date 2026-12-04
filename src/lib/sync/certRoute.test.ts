import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error plain JS server module
import { createCertRouter } from '../../../server/cert.js';
// @ts-expect-error express ships no types in this project
import express from 'express';

let server: { close: () => void; address: () => unknown }, base = '', dir = '';
beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'wb-cert-'));
  writeFileSync(path.join(dir, 'cert.pem'), '-----BEGIN CERTIFICATE-----\nPUBLIC\n-----END CERTIFICATE-----\n');
  writeFileSync(path.join(dir, 'key.pem'), '-----BEGIN PRIVATE KEY-----\nSECRET\n-----END PRIVATE KEY-----\n');
  const app = express();
  app.use(createCertRouter({ certFile: path.join(dir, 'cert.pem') }));
  await new Promise<void>((r) => { server = app.listen(0, '127.0.0.1', () => r()); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); });

describe('certificate helper', () => {
  it('serves the public certificate as x509 CA cert on .cer and .pem', async () => {
    for (const p of ['/wellbee-cert.cer', '/wellbee-cert.pem']) {
      const r = await fetch(base + p);
      expect(r.status).toBe(200);
      expect(r.headers.get('content-type')).toBe('application/x-x509-ca-cert');
      const body = await r.text();
      expect(body).toContain('BEGIN CERTIFICATE');
      expect(body).not.toContain('PRIVATE KEY');
    }
  });
  it('cannot serve the key', async () => {
    for (const p of ['/key.pem', '/certs/key.pem', '/wellbee-cert.cer/../key.pem', '/wellbee-cert.key', '/wellbee-cert.cer?f=key.pem']) {
      const r = await fetch(base + p);
      expect(r.status === 404 || !(await r.text()).includes('PRIVATE KEY')).toBe(true);
    }
  });
  it('refuses a key file as the cert path and a key-bearing cert file', async () => {
    expect(() => createCertRouter({ certFile: path.join(dir, 'key.pem') })).toThrow();
    writeFileSync(path.join(dir, 'bundle.pem'), '-----BEGIN PRIVATE KEY-----\nX\n-----END PRIVATE KEY-----\n');
    const app = express(); app.use(createCertRouter({ certFile: path.join(dir, 'bundle.pem') }));
    const s = await new Promise<{ close: () => void; address: () => unknown }>((r) => { const x = app.listen(0, '127.0.0.1', () => r(x)); });
    const r = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/wellbee-cert.cer`);
    expect(r.status).toBe(500); s.close();
  });
});
