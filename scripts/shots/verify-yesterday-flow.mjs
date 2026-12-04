import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'screenshots');
const browser = await chromium.launch({ headless: true });

async function verifyFlow(theme = 'light', isDesktop = false) {
  const viewport = isDesktop ? { width: 1280, height: 800 } : { width: 390, height: 844 };
  const ctx = await browser.newContext({ viewport });
  await ctx.addInitScript(() => {
    try { sessionStorage.setItem('wellbee.sample', '1'); } catch { /* */ }
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));

  const th = theme === 'mono' ? '?theme=mono' : '';

  console.log(`\n--- Running verification: theme=${theme}, desktop=${isDesktop} ---`);

  // 1. HOME TODAY
  await page.goto(`http://127.0.0.1:3000/${th}#/`, { waitUntil: 'networkidle' });
  await page.locator('[data-testid=sample-banner]').waitFor({ timeout: 15000 });
  const todaySwitcher = page.locator('[data-testid=today-day]');
  await todaySwitcher.waitFor({ timeout: 10000 });
  console.log('Today switcher text initial:', await todaySwitcher.innerText());

  // Click prev on DaySwitcher
  const prevBtn = page.locator('.day-switcher__btn').first();
  await prevBtn.click();
  await page.waitForTimeout(500);
  console.log('Today switcher text after prev:', await todaySwitcher.innerText());

  const shotToday = path.join(OUT, `verify-today-${theme}${isDesktop ? '-desktop' : ''}.png`);
  await page.screenshot({ path: shotToday, fullPage: true });
  console.log('Saved:', shotToday);

  // 2. FITNESS
  await page.goto(`http://127.0.0.1:3000/${th}#/fitness/today`, { waitUntil: 'networkidle' });
  const fitSwitcher = page.locator('[data-testid=fitness-day]');
  await fitSwitcher.waitFor({ timeout: 10000 });
  console.log('Fitness Today switcher initial:', await fitSwitcher.innerText());
  const fitPrev = page.locator('.day-switcher__btn').first();
  await fitPrev.click();
  await page.waitForTimeout(500);
  console.log('Fitness Today switcher after prev:', await fitSwitcher.innerText());

  const shotFit = path.join(OUT, `verify-fit-today-${theme}${isDesktop ? '-desktop' : ''}.png`);
  await page.screenshot({ path: shotFit, fullPage: true });
  console.log('Saved:', shotFit);

  // Fitness Body
  await page.goto(`http://127.0.0.1:3000/${th}#/fitness/body`, { waitUntil: 'networkidle' });
  const bodySwitcher = page.locator('[data-testid=fitness-day]');
  await bodySwitcher.waitFor({ timeout: 10000 });
  console.log('Fitness Body switcher:', await bodySwitcher.innerText());
  const shotBody = path.join(OUT, `verify-fit-body-${theme}${isDesktop ? '-desktop' : ''}.png`);
  await page.screenshot({ path: shotBody, fullPage: true });
  console.log('Saved:', shotBody);

  // 3. MIND TODAY & CALM
  await page.goto(`http://127.0.0.1:3000/${th}#/mind/today`, { waitUntil: 'networkidle' });
  const mindSwitcher = page.locator('[data-testid=mind-day]');
  await mindSwitcher.waitFor({ timeout: 10000 });
  console.log('Mind Today switcher:', await mindSwitcher.innerText());
  const mindPrev = page.locator('.day-switcher__btn').first();
  await mindPrev.click();
  await page.waitForTimeout(500);
  console.log('Mind Today switcher after prev:', await mindSwitcher.innerText());
  const shotMind = path.join(OUT, `verify-mind-today-${theme}${isDesktop ? '-desktop' : ''}.png`);
  await page.screenshot({ path: shotMind, fullPage: true });
  console.log('Saved:', shotMind);

  // Mind Calm
  await page.goto(`http://127.0.0.1:3000/${th}#/mind/calm`, { waitUntil: 'networkidle' });
  const calmSwitcher = page.locator('[data-testid=calm-day]');
  await calmSwitcher.waitFor({ timeout: 10000 });
  console.log('Mind Calm switcher:', await calmSwitcher.innerText());

  // 4. CYCLE
  await page.goto(`http://127.0.0.1:3000/${th}#/cycle`, { waitUntil: 'networkidle' });
  const cycleSwitcher = page.locator('[data-testid=cycle-day]');
  await cycleSwitcher.waitFor({ timeout: 10000 });
  console.log('Cycle switcher initial:', await cycleSwitcher.innerText());
  const cyclePrev = page.locator('.day-switcher__btn').first();
  await cyclePrev.click();
  await page.waitForTimeout(500);
  console.log('Cycle switcher after prev:', await cycleSwitcher.innerText());
  const shotCycle = path.join(OUT, `verify-cycle-${theme}${isDesktop ? '-desktop' : ''}.png`);
  await page.screenshot({ path: shotCycle, fullPage: true });
  console.log('Saved:', shotCycle);

  await ctx.close();
}

try {
  await verifyFlow('light', false); // Phone Light
  await verifyFlow('mono', false);  // Phone Mono
  await verifyFlow('light', true);  // Desktop Light
  console.log('\nAll verification runs completed successfully!');
} catch (err) {
  console.error('Verification failed:', err);
  process.exit(1);
} finally {
  await browser.close();
}
