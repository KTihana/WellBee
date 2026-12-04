// Doctor report PDF: seeds synthetic data, ticks DNA, prints the page to screenshots/doctor-report-<lang>.pdf with Chromium (headless only).
import seed from './report.mjs';
export default async function (page) {
  await seed(page);
  await page.locator('[data-testid=report-dna]').click().catch(() => {});
  const lang = await page.evaluate(() => document.documentElement.lang);
  await page.emulateMedia({ media: 'print' });
  const file = new URL(`../../screenshots/doctor-report-${lang}.pdf`, import.meta.url).pathname;
  await page.pdf({ path: file, format: 'A4', preferCSSPageSize: true, printBackground: true });
  console.log(file);
  await page.emulateMedia({ media: 'screen' });
}
