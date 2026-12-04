import demo from './backup-demo.mjs';
export default async function (page) {
  await demo(page);
  await page.getByRole('button', { name: /^Less/ }).click();
  await page.locator('#backup').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
}
