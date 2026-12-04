import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:3000';
const PIN = '246810';

async function run() {
  const browser = await chromium.launch({ headless: true });

  const targets = [
    { size: 'phone', vp: { width: 390, height: 844 }, theme: '' },
    { size: 'phone', vp: { width: 390, height: 844 }, theme: 'mono' },
    { size: 'desk', vp: { width: 1280, height: 800 }, theme: '' },
  ];

  for (const { size, vp, theme } of targets) {
    const ctx = await browser.newContext({ viewport: vp, hasTouch: size === 'phone' });
    await ctx.addInitScript((sample) => {
      try {
        sessionStorage.setItem('wellbee.sample', '1');
        localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'en' }, version: 0 }));
      } catch {}
    });

    const page = await ctx.newPage();
    const enter = async () => {
      for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click();
      await page.locator('.keypad__key--ok').click();
    };

    const themeQuery = theme ? `?theme=${theme}` : '';
    await page.goto(`${BASE}/${themeQuery}#/`, { waitUntil: 'networkidle' });
    if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) {
      await enter();
      await page.waitForTimeout(200);
      await enter();
      await page.locator('.lock').waitFor({ state: 'detached' });
    }
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
    await page.waitForTimeout(1000);

    // 1. Skincare Tabs
    console.log(`Checking skincare on ${size} ${theme || 'light'}...`);
    await page.goto(`${BASE}/${themeQuery}#/skincare/today`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    // Switch to yesterday on skincare
    const skinPrev = page.locator('.day-switcher__btn').first();
    await skinPrev.click();
    await page.waitForTimeout(500);
    const skinLabel = await page.locator('[data-testid=skin-day]').innerText();
    console.log(`  skincare/today date: ${skinLabel}`);
    await page.screenshot({ path: `screenshots/verify-yesterday-skin-today-${size}-${theme || 'light'}.png`, fullPage: true });

    // Products
    await page.goto(`${BASE}/${themeQuery}#/skincare/products`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const prodLabel = await page.locator('[data-testid=skin-products-day]').innerText();
    console.log(`  skincare/products date: ${prodLabel}`);
    await page.screenshot({ path: `screenshots/verify-yesterday-skin-products-${size}-${theme || 'light'}.png`, fullPage: true });

    // Progress
    await page.goto(`${BASE}/${themeQuery}#/skincare/progress`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const progLabel = await page.locator('[data-testid=skin-progress-day]').innerText();
    console.log(`  skincare/progress date: ${progLabel}`);
    await page.screenshot({ path: `screenshots/verify-yesterday-skin-progress-${size}-${theme || 'light'}.png`, fullPage: true });

    // Massage
    await page.goto(`${BASE}/${themeQuery}#/skincare/massage`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const massLabel = await page.locator('[data-testid=skin-massage-day]').innerText();
    console.log(`  skincare/massage date: ${massLabel}`);
    await page.screenshot({ path: `screenshots/verify-yesterday-skin-massage-${size}-${theme || 'light'}.png`, fullPage: true });

    // Treatments
    await page.goto(`${BASE}/${themeQuery}#/skincare/treatments`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const treatLabel = await page.locator('[data-testid=skin-needling-day]').innerText();
    console.log(`  skincare/treatments date: ${treatLabel}`);
    await page.screenshot({ path: `screenshots/verify-yesterday-skin-treatments-${size}-${theme || 'light'}.png`, fullPage: true });

    // 2. Hair Care Tabs
    console.log(`Checking haircare on ${size} ${theme || 'light'}...`);
    await page.goto(`${BASE}/${themeQuery}#/haircare/today`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const hairPrev = page.locator('.day-switcher__btn').first();
    await hairPrev.click();
    await page.waitForTimeout(500);
    const hairLabel = await page.locator('[data-testid=hair-day]').innerText();
    console.log(`  haircare/today date: ${hairLabel}`);
    await page.screenshot({ path: `screenshots/verify-yesterday-hair-today-${size}-${theme || 'light'}.png`, fullPage: true });

    // Hair Progress
    await page.goto(`${BASE}/${themeQuery}#/haircare/progress`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const hairProgLabel = await page.locator('[data-testid=hair-progress-day]').innerText();
    console.log(`  haircare/progress date: ${hairProgLabel}`);
    await page.screenshot({ path: `screenshots/verify-yesterday-hair-progress-${size}-${theme || 'light'}.png`, fullPage: true });

    // Hair Treatments
    await page.goto(`${BASE}/${themeQuery}#/haircare/treatments`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const hairNeedleLabel = await page.locator('[data-testid=hair-needling-day]').innerText();
    console.log(`  haircare/treatments date: ${hairNeedleLabel}`);
    await page.screenshot({ path: `screenshots/verify-yesterday-hair-treatments-${size}-${theme || 'light'}.png`, fullPage: true });

    // 3. Teeth Tabs
    console.log(`Checking teeth on ${size} ${theme || 'light'}...`);
    await page.goto(`${BASE}/${themeQuery}#/teeth/today`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const teethPrev = page.locator('.day-switcher__btn').first();
    await teethPrev.click();
    await page.waitForTimeout(500);
    const teethLabel = await page.locator('[data-testid=teeth-day]').innerText();
    console.log(`  teeth/today date: ${teethLabel}`);
    await page.screenshot({ path: `screenshots/verify-yesterday-teeth-today-${size}-${theme || 'light'}.png`, fullPage: true });

    // Teeth Gums
    await page.goto(`${BASE}/${themeQuery}#/teeth/gums`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const teethGumsLabel = await page.locator('[data-testid=teeth-day]').innerText();
    console.log(`  teeth/gums date: ${teethGumsLabel}`);
    await page.screenshot({ path: `screenshots/verify-yesterday-teeth-gums-${size}-${theme || 'light'}.png`, fullPage: true });

    await page.close();
  }

  await browser.close();
  console.log('All yesterday logging screenshots captured successfully!');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
