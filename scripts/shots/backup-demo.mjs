// Headless demo steps for the Settings > Backup screenshot: set a backup code and make one download backup.
export default async function (page) {
  await page.getByRole('button', { name: /Set a backup code/ }).click();
  const inputs = page.locator('.bk-form input[type=password]');
  await inputs.nth(0).fill('demo backup code 1');
  await inputs.nth(1).fill('demo backup code 1');
  await page.getByRole('button', { name: 'Save code' }).click();
  await page.getByRole('button', { name: 'Back up now' }).waitFor();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Back up now' }).click();
  await dl;
  await page.waitForTimeout(600);
}
