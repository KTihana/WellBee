// Sample data mode: open the doctor report on made-up data (all time, everything included) and save the PDFs. HEADLESS ONLY.
// Usage: node scripts/shots/sample-report.mjs [webkit|chromium]
import { chromium, webkit } from 'playwright';
import { PDFDocument } from 'pdf-lib';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [eng = 'webkit'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
for (const lg of ['en', 'hr']) {
  // the app language decides the language of the made-up free text (Peanuts / Kikiriki); the PDF language switch is set to match
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true, locale: lg === 'hr' ? 'hr-HR' : 'en-GB' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('wellbee.sample', '1'); localStorage.removeItem('wellbee.pdf.lang'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
  const tid = (x) => page.locator(`[data-testid="${x}"]`);
  await page.goto('http://localhost:3000/#/health/review', { waitUntil: 'load' });
  await tid('sample-banner').waitFor({ timeout: 90000 });
  await tid('report-open').waitFor({ timeout: 90000 }); await page.waitForTimeout(1500);
  if (lg === 'en') await page.screenshot({ path: path.join(OUT, 'sample-banner-review.png'), fullPage: false });
  await tid('report-open').click(); await page.waitForTimeout(1500);
  await tid('report-all').click(); await page.waitForTimeout(600);
  if (!process.env.DEFAULTS) for (const id of ['journal', 'private', 'dna', 'practice']) if ((await tid(`report-inc-${id}`).getAttribute('aria-pressed')) === 'false') await tid(`report-inc-${id}`).click();
  await page.waitForTimeout(1200);
  await tid(`pdf-lang-${lg}`).click(); await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, `sample-report-sheet-${lg}.png`) });
  for (const detail of ['full', 'short']) {
    await tid(`pdf-detail-${detail}`).click(); await page.waitForTimeout(1500);
    const tag = (detail === 'short' ? `${lg}-short` : lg) + (process.env.DEFAULTS ? '-defaults' : '');
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), tid('pdf-download').click()]);
    const f = path.join(OUT, `sample-report-${tag}.pdf`); await d.saveAs(f); console.log(f, d.suggestedFilename());
    // one PNG per page: split with pdf-lib, convert with sips (pdftoppm is not installed here)
    const src = await PDFDocument.load(await readFile(f)); console.log(tag, 'pages', src.getPageCount());
    for (let i = 0; i < src.getPageCount(); i++) {
      const one = await PDFDocument.create(); const [p] = await one.copyPages(src, [i]); one.addPage(p);
      const tmp = path.join(OUT, `sample-report-${tag}-p${i + 1}.pdf`); await writeFile(tmp, await one.save());
      execFileSync('sips', ['-s', 'format', 'png', tmp, '--out', path.join(OUT, `sample-report-${tag}-p${i + 1}.png`)], { stdio: 'ignore' });
      execFileSync('rm', [tmp]);
    }
  }
  await ctx.close();
}
await browser.close();
