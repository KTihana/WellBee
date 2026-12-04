/* WellBee service worker: offline app shell. Production builds only (src/lib/sw/register.ts). dist/sw.js gets its file list and
 * version from scripts/sw-manifest.mjs after `vite build`. Never touches /api/* (sync), so sync always goes to the network. */
const PRECACHE = /*__PRECACHE__*/[];
const VERSION = /*__VERSION__*/'dev';
const SHELL = `wb-shell-${VERSION}`;
const RUNTIME = 'wb-runtime';
const scope = self.registration.scope;
const url = (p) => new URL(p, scope).href;

self.addEventListener('install', (e) => {
  if (VERSION === 'dev') { e.waitUntil(self.skipWaiting()); return; }
  // No skipWaiting: a new version waits and takes over the next time WellBee is opened, so nothing reloads under the user.
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE.map((p) => new Request(url(p), { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (VERSION === 'dev') {
      for (const k of await caches.keys()) if (k.startsWith('wb-')) await caches.delete(k);
      await self.clients.claim();
      await self.registration.unregister();
      for (const c of await self.clients.matchAll({ type: 'window' })) await c.navigate(c.url).catch(() => undefined);
      return;
    }
    for (const k of await caches.keys()) if (k.startsWith('wb-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data?.type === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION);
});

const SKIP = /^(api\/|wellbee-cert\.|dna\.pkg\.enc|models\/)/;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin || SKIP.test(u.pathname.slice(new URL(scope).pathname.length))) return; // network as usual
  e.respondWith((async () => {
    if (req.mode === 'navigate') {
      // App shell first: opens instantly with no network. The hash route lives in the URL, so one index.html serves every screen.
      return (await caches.match(url('index.html'))) ?? fetch(req);
    }
    const hit = await caches.match(req, { ignoreSearch: false });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      // Big lazy files (speech/barcode wasm, OCR) are kept after first use; they are hashed or versioned, so cache-first is safe.
      if (res.ok && res.status === 200 && /\/(assets|ocr)\//.test(u.pathname)) (await caches.open(RUNTIME)).put(req, res.clone());
      return res;
    } catch {
      return Response.error();
    }
  })());
});
