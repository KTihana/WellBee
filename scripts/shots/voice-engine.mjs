// Dev-only check of the on-device Whisper pipeline: loads the model from /models in headless Chromium, transcribes WAV clips (16 kHz mono PCM16),
// prints text + timings. Usage: node scripts/shots/voice-engine.mjs en.wav:en hr.wav:hr  HEADLESS ONLY.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const clips = process.argv.slice(2).map((a) => { const [f, lang] = a.split(':'); const b = readFileSync(f); const pcm = new Int16Array(b.buffer.slice(b.byteOffset + 44, b.byteOffset + b.length - ((b.length - 44) % 2))); return { lang, pcm: Array.from(pcm) }; });
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext()).newPage();
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('console', m.type(), m.text().slice(0, 200)); });
const requests = new Set();
page.on('request', (r) => { try { requests.add(new URL(r.url()).host); } catch { /* data: urls */ } });
await page.goto('http://localhost:3000/api/health');
const res = await page.evaluate(async (clips) => {
  const e = await import('/src/lib/speech/engine.ts');
  const t0 = performance.now();
  let last = 0; const unsub = e.useVoice.subscribe((s) => { last = s.progress; });
  await e.prepareVoice();
  const out = { loadMs: Math.round(performance.now() - t0), isolated: self.crossOriginIsolated, texts: [] };
  for (const c of clips) {
    const f = Float32Array.from(c.pcm, (v) => v / 32768);
    const t1 = performance.now();
    const text = await e.transcribe(f, c.lang);
    out.texts.push({ lang: c.lang, sec: +(c.pcm.length / 16000).toFixed(1), ms: Math.round(performance.now() - t1), text });
  }
  unsub();
  out.cacheKeys = await caches.keys();
  return out;
}, clips);
console.log(JSON.stringify(res, null, 1));
console.log('hosts contacted:', [...requests].join(', '));
// second load in the same profile: the big files must come from Cache Storage, not the network
const big = [];
page.on('request', (r) => { if (/\.onnx|ort-wasm/.test(r.url())) big.push(r.url()); });
await page.goto('http://localhost:3000/api/health');
const again = await page.evaluate(async () => { const e = await import('/src/lib/speech/engine.ts'); const t = performance.now(); await e.prepareVoice(); return Math.round(performance.now() - t); });
console.log('second load ms', again, 'network requests for model/runtime files:', big.length);
await browser.close();
