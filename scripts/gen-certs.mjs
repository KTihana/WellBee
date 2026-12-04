// Generates a local self-signed certificate into certs/ (gitignored) so WebCrypto works over the LAN (https://<ip>:3443).
// Usage: npm run certs   (re-run with --force to regenerate; extra hostnames/IPs as args)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'certs');
const key = path.join(dir, 'key.pem');
const cert = path.join(dir, 'cert.pem');
const args = process.argv.slice(2);
const force = args.includes('--force');

if (existsSync(key) && existsSync(cert) && !force) {
  console.log('certs/ already exists (use --force to regenerate)');
  process.exit(0);
}
mkdirSync(dir, { recursive: true });

const ips = new Set(['127.0.0.1', '192.168.0.69']);
for (const list of Object.values(os.networkInterfaces()))
  for (const i of list ?? []) if (i.family === 'IPv4' && !i.internal) ips.add(i.address);
const names = new Set(['localhost', os.hostname()]);
// The Mac's stable Bonjour name (https://<name>.local:3443) keeps working when its LAN IP changes.
try { const local = execFileSync('scutil', ['--get', 'LocalHostName'], { encoding: 'utf8' }).trim(); if (local) names.add(`${local}.local`); } catch { /* not a Mac */ }
for (const a of args.filter((x) => !x.startsWith('--'))) (/^[\d.]+$/.test(a) ? ips : names).add(a);

const san = [...[...names].map((n) => `DNS:${n}`), ...[...ips].map((i) => `IP:${i}`)].join(',');
execFileSync('openssl', [
  'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '825',
  '-keyout', key, '-out', cert, '-subj', '/CN=WellBee dev', '-addext', `subjectAltName=${san}`,
], { stdio: 'inherit' });
console.log(`Created certs/key.pem + certs/cert.pem for ${san}`);
