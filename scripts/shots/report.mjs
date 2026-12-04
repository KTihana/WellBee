// Doctor report shots: seeds SYNTHETIC logs (labs, periods, check-ups, supplements, sleep, weight, profile) through the app's own modules, headless only.
export default async function (page) {
  await page.evaluate(async () => {
    const log = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const { useProfile } = await import('/src/features/setup/profileStore.ts');
    const today = dayKey(); const day = (b) => addDays(today, -b);
    await useProfile.getState().save({ heightCm: 168, weightKg: 61, ageYears: 31 });
    const lab = log.logService('labs');
    for (const [b, a, v, u] of [[70, 'ferritin', 18, 'µg/L'], [14, 'ferritin', 26, 'µg/L'], [14, 'vitamin_d', 42, 'nmol/L'], [14, 'tsh', 2.1, 'mIU/L'], [14, 'hemoglobin', 118, 'g/L'], [160, 'b12', 300, 'pmol/L']])
      await lab.create({ date: day(b), results: [{ analyte: a, value: v, unit: u }], attachmentPhotoIds: [] });
    let off = 20; const starts = [off]; for (const g of [28, 29, 27, 28]) { off += g; starts.push(off); }
    for (const o of starts) await log.logService('periods').create({ start: day(o), end: addDays(day(o), 4) });
    for (const o of [3, 4, 22, 23, 50]) await log.logService('cycleDays').create({ date: day(o), symptoms: ['cramps', 'bloating'] });
    await log.logService('checkups').create({ title: 'Dentist', specialty: 'dentist', lastDate: day(200), nextDue: addDays(day(200), 182), everyMonths: 6 });
    await log.logService('checkups').create({ title: 'Eye check', specialty: 'ophthalmology', lastDate: day(100), nextDue: addDays(day(100), 730), everyMonths: 24 });
    for (const [n, d, u] of [['Vitamin D', 1000, 'IU'], ['Iron', 14, 'mg']]) await log.logService('supplements').create({ name: n, dose: d, doseUnit: u, schedule: { kind: 'everyNDays', startDate: today, interval: 1 }, timesOfDay: ['morning'], basis: 'self', startedOn: today, pregnancySafe: null });
    for (let i = 0; i < 40; i++) await log.logService('sleepLog').create({ date: day(i), durationMin: 400 + (i % 5) * 15, quality: 3 + (i % 3 === 0 ? 1 : 0) });
    for (let i = 0; i < 12; i++) await log.logService('bodyLog').create({ date: day(i * 5), weightKg: 60 + (i % 4) * 0.5, source: 'manual' });
  });
  // the profile store the app mounted is a different module copy than the one seeded here: reload and unlock so it reads the saved profile
  await page.reload({ waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=unlock]').waitFor({ timeout: 3000 }).then(() => true, () => false)) {
    for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click();
    await page.locator('.keypad__key--ok').click();
    await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 });
  }
  await page.waitForTimeout(1500);
}
