import { repos } from '../db/repos.ts';
import type { HelpAnswer, PmsKey } from '../db/mind-entities.ts';
import type { Ctx } from './seed.ts';

const day = (c: Ctx, d: string): number => { const s = [...c.periodStarts].reverse().find((x) => x <= d); return s ? Math.round((Date.parse(d) - Date.parse(s)) / 864e5) + 1 : 15; };
const hhmm = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
const shift = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

/** Mind phase 2 sample data in the app language: energy, focus and company on most days, cycle mood in the second half of each cycle (worse in the last days), a few hard moments, "did it help" answers, good things, one monthly check. */
export async function seedMindCare(c: Ctx): Promise<void> {
  const good = [
    c.L('A long walk in the sun', 'Dugo šetanje na suncu'), c.L('Coffee with a friend', 'Kava s prijateljicom'), c.L('Finished a task I was avoiding', 'Završila sam zadatak koji sam odgađala'),
    c.L('A good meal', 'Fino jelo'), c.L('Slept well', 'Dobro sam spavala'), c.L('A message from my sister', 'Poruka od sestre'), c.L('Tidied my desk', 'Pospremila sam stol'),
  ];
  const helpedBy = ['meditation:breath', 'meditation:bodyScan', 'vent', 'cold'];
  for (const [i, d] of c.days.entries()) {
    const cd = day(c, d), luteal = cd >= 16, late = cd >= 24 || cd <= 2;
    if (c.r.chance(0.8)) await repos.mindLog.put({ kind: 'energy', date: d, time: hhmm(10, c.r.int(0, 50)), level: Math.max(1, Math.min(5, Math.round(c.r.around(late ? 2.7 : 3.6, 0.9)))) } as never);
    if (c.r.chance(0.75)) await repos.mindLog.put({ kind: 'focus', date: d, time: hhmm(11, c.r.int(0, 50)), level: Math.max(1, Math.min(5, Math.round(c.r.around(late ? 2.6 : 3.5, 0.9)))) } as never);
    if (c.r.chance(0.7)) await repos.mindLog.put({ kind: 'social', date: d, time: hhmm(18, c.r.int(0, 50)), social: c.r.pick(['none', 'bit', 'bit', 'lot'] as const) } as never);
    if (luteal && c.r.chance(0.85)) {
      const symptoms = (['swings', 'irritable', 'anxious', 'low'] as PmsKey[]).filter(() => c.r.chance(late ? 0.55 : 0.18));
      await repos.mindLog.put({ kind: 'pms', date: d, time: hhmm(20, c.r.int(0, 50)), symptoms, phase: 'luteal', cycleDay: cd } as never);
    }
    if (c.r.chance(late ? 0.22 : 0.05)) await repos.mindLog.put({ kind: 'hard', date: d, time: hhmm(c.r.pick([9, 14, 19, 21]), c.r.int(0, 50)), intensity: c.r.pick([1, 2, 2, 3] as const), triggers: c.r.pick([['work'], ['tired'], ['people', 'tired'], ['work', 'money'], []]) } as never);
    if (i > 14 && c.r.chance(0.2)) await repos.mindLog.put({ kind: 'helped', date: d, time: hhmm(12, c.r.int(0, 50)), what: c.r.pick(helpedBy), answer: c.r.pick<HelpAnswer>(['yes', 'yes', 'yes', 'bit', 'no']) } as never);
    if (c.r.chance(0.4)) await repos.mindLog.put({ kind: 'good', date: d, time: hhmm(21, c.r.int(0, 50)), lines: [c.r.pick(good), ...(c.r.chance(0.5) ? [c.r.pick(good)] : [])].filter((x, k, a) => a.indexOf(x) === k) } as never);
  }
  await repos.mindLog.put({ kind: 'burnout', date: shift(c.today, -12), answers: [2, 1, 2, 0, 2, 1] } as never);
}
