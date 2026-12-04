// Headless e2e of first-unlock DNA provisioning with a SYNTHETIC package (never her file).
//   node scripts/dna/e2e-provision.mjs [baseUrl]        needs the dev server (https://localhost:3443) and writes/removes private/dna.pkg.enc
// Case A: provisioning PIN differs from the app PIN -> the prompt appears once -> install -> profile ready.
// Case B (fresh browser): provisioning PIN == app PIN -> installed silently, no prompt.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toMyHeritage } from '../../src/lib/dna/testFixtures.ts';

const base = process.argv[2] ?? 'https://localhost:3443';
const APP_PIN = '482913';
const pkg = path.resolve('private', 'dna.pkg.enc');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-e2e-'));
const file = path.join(tmp, 'synthetic.csv');
fs.writeFileSync(file, toMyHeritage([
  { rsid: 'rs429358', chr: '19', pos: 1, gt: 'CT' }, { rsid: 'rs7412', chr: '19', pos: 2, gt: 'CC' },
  { rsid: 'rs1801133', chr: '1', pos: 3, gt: 'AG' },
]));
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
let failed = false;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); failed = true; } else console.log('ok  ', m); };

async function run(provPin, expectPrompt) {
  execFileSync(process.execPath, ['scripts/dna/build-package.mjs', file, '--test-pin', provPin], { stdio: 'ignore' });
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const type = async (pin) => { for (const d of pin) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(base);
  await page.waitForSelector('[data-testid=create-pin]');
  await type(APP_PIN);
  await page.waitForSelector('text=/Repeat your PIN/');
  await type(APP_PIN);
  await page.waitForSelector('.shell', { timeout: 20000 });
  if (expectPrompt) {
    await page.waitForSelector('[data-testid=dna-provision]', { timeout: 20000 });
    assert(true, 'prompt shown when the provisioning PIN differs');
    await type('000000');
    await page.waitForSelector('[data-testid=dna-provision] .lock__error:has-text("does not open")');
    assert(true, 'wrong provisioning PIN is rejected');
    const p = `screenshots/dna-provision-${stamp()}.png`;
    await page.screenshot({ path: p });
    console.log(p);
    await type(provPin);
    await page.waitForSelector('[data-testid=dna-provision]', { state: 'detached', timeout: 20000 });
    assert(true, 'prompt closes after the right PIN');
  } else {
    await page.waitForFunction(async () => { const m = await import('/src/lib/dna/dnaStore.ts'); return m.useDna.getState().provision === 'done'; }, null, { timeout: 20000 });
    assert((await page.locator('[data-testid=dna-provision]').count()) === 0, 'no prompt when the provisioning PIN equals the app PIN');
  }
  const res = await page.evaluate(async () => {
    const m = await import('/src/lib/dna/dnaStore.ts');
    await m.useDna.getState().refreshProfile({ pregnancyMode: 'off' });
    const s = m.useDna.getState();
    const apoe = s.profile?.markers.find((x) => x.id === 'APOE_haplotype');
    return { status: s.profileStatus, snps: s.profile?.diagnostics.snps, apoe: apoe?.genotype, notTested: s.profile?.notTested.map((n) => n.id) };
  });
  assert(res.status === 'ready' && res.snps === 3, `profile computed in the worker (${res.snps} SNPs)`);
  assert(res.apoe === 'e3/e4', 'APOE called from both SNPs');
  assert(res.notTested.includes('hfe_c282y') && !res.notTested.includes('apoe'), 'not-tested list: HFE listed, APOE not');
  // lock + reload: provisioning is not repeated, profile loads from the encrypted store
  await page.reload();
  await page.waitForSelector('[data-testid=unlock]');
  await type(APP_PIN);
  await page.waitForSelector('.shell', { timeout: 20000 });
  await page.waitForFunction(async () => { const m = await import('/src/lib/dna/dnaStore.ts'); return m.useDna.getState().provision === 'done'; }, null, { timeout: 20000 });
  assert((await page.locator('[data-testid=dna-provision]').count()) === 0, 'second unlock: no prompt, already installed');
  await browser.close();
}

try {
  await run('735190', true);
  await run(APP_PIN, false);
} finally {
  fs.rmSync(pkg, { force: true }); // never leave the synthetic package behind
  fs.rmSync(tmp, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
