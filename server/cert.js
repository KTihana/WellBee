import fs from 'node:fs';
import express from 'express';

/**
 * Certificate helper for phones: GET /wellbee-cert.cer and /wellbee-cert.pem serve the PUBLIC certificate and nothing else.
 * The file path is fixed (no request input reaches the file system), and a cert path named like a key is refused at startup.
 */
export function createCertRouter({ certFile }) {
  if (/key/i.test(certFile.split('/').pop() ?? '')) throw new Error('certFile must be the public certificate');
  const router = express.Router();
  const send = (req, res) => {
    let pem;
    try { pem = fs.readFileSync(certFile); } catch { return res.status(404).type('text/plain').send('No certificate'); }
    if (pem.includes('PRIVATE KEY')) return res.status(500).type('text/plain').send('Refusing to serve a private key');
    res.set({ 'Content-Type': 'application/x-x509-ca-cert', 'Content-Disposition': 'attachment; filename="wellbee-cert.cer"', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.send(pem);
  };
  router.get(['/wellbee-cert.cer', '/wellbee-cert.pem'], send);
  return router;
}
