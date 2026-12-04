// Setup step 4: type two different codes and press Finish -> inline error, nothing lost.
export default async function (page) {
  const i = page.locator('.setup input[type=password]');
  await i.nth(0).fill('first code here');
  await i.nth(1).fill('other code here');
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.waitForTimeout(300);
}
