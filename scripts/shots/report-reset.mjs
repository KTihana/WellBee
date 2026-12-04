// Include-my-DNA is off on every open: tick it, leave Review, come back, it must be off again. Also prints PDF page 2 (the DNA page) to screenshots/doctor-report-p2.pdf.
import seed from './report.mjs';
export default async function (page) {
  await seed(page);
  const tick = page.locator('[data-testid=report-dna]');
  await tick.click();
  console.log('ticked:', await tick.isChecked());
  await page.evaluate(() => { location.hash = '#/health/labs'; }); await page.waitForTimeout(500);
  await page.evaluate(() => { location.hash = '#/health/review?dnaDemo=1'; }); await page.waitForTimeout(800);
  const off = !(await page.locator('[data-testid=report-dna]').isChecked());
  console.log('off after reopening:', off);
  if (!off) process.exit(1);
  await page.locator('[data-testid=report-dna]').click();
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: new URL('../../screenshots/doctor-report-p2.pdf', import.meta.url).pathname, format: 'A4', preferCSSPageSize: true, pageRanges: '2' });
}
