import express from 'express';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSyncRouter } from './server/sync.js';
import { createCertRouter } from './server/cert.js';
import { createApkRouter, createSyncCors } from './server/apk.js';
import { createAiRouter } from './server/ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const server = http.createServer(app);
const PORT = Number(process.env.PORT) || 3000;
const HTTPS_PORT = Number(process.env.HTTPS_PORT) || 3443;
// HTTPS (self-signed, `npm run certs`) is needed for WebCrypto on the LAN. Optional: skipped when certs/ is missing.
const keyFile = path.join(__dirname, 'certs', 'key.pem');
const certFile = path.join(__dirname, 'certs', 'cert.pem');
const secureServer = fs.existsSync(keyFile) && fs.existsSync(certFile)
  ? https.createServer({ key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) }, app)
  : null;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';

// Cross-origin isolation lets the on-device speech model use several WebAssembly threads (about 3x faster). Safe here: every asset is
// served from this origin (no CDN fonts/scripts), so require-corp blocks nothing.
app.use((req, res, next) => { res.set({ 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }); next(); });

// Device sync (docs/sync.md): ciphertext only, stored in data/sync/ (gitignored).
// Android app (docs/android.md): CORS for https://localhost on /api/sync/* only, and the signed APK download.
app.use('/api/sync', createSyncCors());
app.use(createApkRouter({ apkFile: path.join(__dirname, 'dist-apk', 'wellbee.apk') }));
app.use('/api/sync', createSyncRouter({ dir: path.join(__dirname, 'data', 'sync') }));

// Phone setup (docs/data-safety.md): the public certificate only, never key.pem.
app.use(createCertRouter({ certFile }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/ai', createSyncCors(), createAiRouter({ rootDir: __dirname }));

// Encrypted DNA package built by `npm run dna:build` (docs/dna-engine.md section 12). Dev: served from private/ (gitignored);
// production: dist/ gets a copy at build time. AES-256-GCM under the provisioning PIN, so the bytes are useless without it.
// Served on both ports; prefer https. Explicit 404 when absent so the SPA fallback never answers with index.html.
const DNA_PKG_PRIVATE = path.join(__dirname, 'private', 'dna.pkg.enc');
const DNA_PKG_DIST = path.join(__dirname, 'dist', 'dna.pkg.enc');
app.get('/dna.pkg.enc', (req, res) => {
  const file = [DNA_PKG_PRIVATE, ...(process.env.NODE_ENV === 'production' ? [DNA_PKG_DIST] : [])].find((f) => fs.existsSync(f));
  if (!file) return res.status(404).type('text/plain').send('No DNA package');
  res.set({ 'Cache-Control': 'no-store', 'Content-Type': 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
  res.sendFile(file);
});

const LATEST_BACKUP = fs.existsSync(path.join(__dirname, 'public/wellbee-backup-latest.wbk'))
  ? path.join(__dirname, 'public/wellbee-backup-latest.wbk')
  : path.join(__dirname, 'wellbee-backup-2026-11-14.wbk');
app.get('/wellbee-backup-latest.wbk', (req, res) => {
  if (!fs.existsSync(LATEST_BACKUP)) return res.status(404).type('text/plain').send('No backup');
  res.set({ 'Cache-Control': 'no-store', 'Content-Type': 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
  res.sendFile(LATEST_BACKUP);
});

// On-device speech model (`npm run models:fetch` fills models/, gitignored). Served from our own origin so the browser never calls a
// third-party host; the app caches it in Cache Storage after the first download. Missing files answer 404 (never the SPA fallback).
app.use('/models', express.static(path.join(__dirname, 'models'), { fallthrough: false, maxAge: '30d', immutable: true }));
app.use('/models', (err, req, res, next) => (err?.status === 404 ? res.status(404).type('text/plain').send('No model') : next(err)));

if (isProd) {
  const dist = path.join(__dirname, 'dist');
  app.use(express.static(dist));
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.sendFile(path.join(dist, 'index.html'));
  });
} else {
  // Vite in middleware mode. HMR websocket shares our HTTP server (same port 3000),
  // and clientPort is left unset so the browser connects to whatever host it loaded from (LAN works).
  const { createServer } = await import('vite');
  const vite = await createServer({
    server: { middlewareMode: true, hmr: { server } },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

if (secureServer) {
  // Vite attaches its HMR websocket to `server` only; forward upgrades from the HTTPS port to it.
  secureServer.on('upgrade', (...args) => server.emit('upgrade', ...args));
  secureServer.listen(HTTPS_PORT, HOST, () => console.log(`WellBee https listening on https://${HOST}:${HTTPS_PORT}`));
} else {
  console.warn('No certs/ found: HTTPS disabled. Run `npm run certs` (WebCrypto needs https or localhost).');
}

server.listen(PORT, HOST, () => {
  console.log(`WellBee (${isProd ? 'production' : 'dev'}) listening on http://${HOST}:${PORT}`);
});
