import fs from 'node:fs';
import express from 'express';

/**
 * Android app support (docs/android.md).
 *  - CORS for /api/sync/* from the APK's WebView origin (https://localhost) only. The app normally uses native HTTP, which ignores CORS;
 *    this is the fallback for a WebView fetch. No wildcard, no credentials, and nothing outside /api/sync.
 *  - GET /wellbee.apk serves the newest signed build, and only that one file (fixed path, no request input reaches the file system).
 */
export const APK_ORIGIN = 'https://localhost';

export function createSyncCors() {
  return (req, res, next) => {
    if (req.headers.origin !== APK_ORIGIN) return next();
    res.set({ 'Access-Control-Allow-Origin': APK_ORIGIN, Vary: 'Origin' });
    if (req.method === 'OPTIONS') {
      res.set({
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '600',
      });
      return res.status(204).end();
    }
    next();
  };
}

export function createApkRouter({ apkFile }) {
  const router = express.Router();
  router.get('/wellbee.apk', (req, res) => {
    let st;
    try { st = fs.statSync(apkFile); } catch { return res.status(404).type('text/plain').send('No APK built yet. Run: npm run apk'); }
    res.set({ 'Content-Type': 'application/vnd.android.package-archive', 'Content-Disposition': 'attachment; filename="wellbee.apk"', 'Content-Length': String(st.size), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(apkFile).on('error', () => res.destroy()).pipe(res);
  });
  return router;
}
