import demo from './backup-demo.mjs';
// demo leaves the "More" section open (it was opened by "Set a backup code").
export default async function (page) { await demo(page); await page.waitForTimeout(300); }
