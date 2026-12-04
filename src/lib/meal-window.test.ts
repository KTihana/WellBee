import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EVIDENCE, RULES, mealPattern, mealWindow, type MealTime } from './meal-window.ts';
import { sleepWindow, toMin, type DnaNumber, type Usual } from './sleep.ts';

const usual = (bed = '23:00', wake = '07:00', nights = 14): Usual => ({ bed, wake, from: 'usual', nights });
const win = (u: Usual = usual(), dna?: Parameters<typeof sleepWindow>[0]['dna']) => sleepWindow({ usual: u, dna });
const dnaNum = (o: Partial<DnaNumber>): DnaNumber => ({ sources: [{ kind: 'dna', gene: 'MTNR1B', genotype: 'GG', evidence: 'strong', summary: 's' }], ...o });
const days = (n: number, first: string, last: string, from = '2026-11-09'): MealTime[] => Array.from({ length: n }, (_, i) => {
  const d = new Date(`${from}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - i);
  const date = d.toISOString().slice(0, 10);
  return [{ date, time: first }, { date, time: '13:00' }, { date, time: last }];
}).flat();
const TODAY = '2026-11-10';

describe('mealWindow', () => {
  it('defaults: first meal 90 min after waking, last meal is the Sleep page time (single source)', () => {
    const sw = win();
    const w = mealWindow({ sleep: sw })!;
    expect(w.start).toBe('08:30');
    expect(w.end).toBe(sw.lastMeal.time);
    expect(w.end).toBe('20:00');
    expect(w.lengthMin).toBe(690);
    expect(w.basis).toBe('default');
    expect(w.dna).toEqual({ lastMeal: false, chrono: false, genes: [] });
  });

  it('a long day moves the first meal later inside 1-2 h; a short one earlier, never outside 1-2 h', () => {
    const long = mealWindow({ sleep: win(usual('00:30', '06:00')) })!; // last meal 21:30, 90 min start 07:30 = 14 h
    expect(toMin(long.start)).toBe(8 * 60); // wake + 2 h cap
    const short = mealWindow({ sleep: win(usual('21:00', '07:00')) })!; // last meal 18:00, start 08:30 = 9.5 h
    expect(toMin(short.start)).toBe(8 * 60); // wake + 1 h floor
  });

  it('works across midnight (late sleeper)', () => {
    const w = mealWindow({ sleep: win(usual('02:00', '10:00')) })!;
    expect(w.start).toBe('11:30');
    expect(w.end).toBe('23:00');
  });

  it('MTNR1B last-meal target moves the end with the Sleep window, carries markers flag and the moderate trace', () => {
    const sw = win(usual(), { lastMealHours: dnaNum({ set: 4 }) });
    const w = mealWindow({ sleep: sw })!;
    expect(w.end).toBe('19:00');
    expect(w.end).toBe(sw.lastMeal.time);
    expect(w.dna.lastMeal).toBe(true);
    expect(w.dna.genes).toEqual([{ gene: 'MTNR1B', genotype: 'GG', evidence: 'strong' }]);
    expect(w.why.find((x) => x.kind === 'last')).toMatchObject({ key: 'lastDna', evidence: EVIDENCE.mtnr1b });
  });

  it('the chronotype nudge moves both ends and is flagged; once faded it is not', () => {
    const shiftMin = dnaNum({ add: 30 });
    const fresh = mealWindow({ sleep: win(usual('23:00', '07:00', 0), { shiftMin }) })!;
    expect(fresh.dna.chrono).toBe(true);
    expect(fresh.start).toBe('09:00');
    expect(fresh.end).toBe('20:30');
    expect(mealWindow({ sleep: win(usual('23:00', '07:00', 6), { shiftMin }) })!.dna.chrono).toBe(false);
  });

  it('cycle never changes the times; luteal only adds a note with the honest level', () => {
    const base = mealWindow({ sleep: win() })!;
    for (const phase of ['menstrual', 'follicular', 'ovulatory', 'luteal'] as const) {
      const w = mealWindow({ sleep: win(), phase })!;
      expect([w.start, w.end]).toEqual([base.start, base.end]);
      expect(w.why.some((x) => x.kind === 'cycle')).toBe(phase === 'luteal');
    }
    expect(mealWindow({ sleep: win(), phase: 'luteal' })!.why.find((x) => x.kind === 'cycle')!.evidence!.level).toBe('emerging');
  });

  it('nothing for trying / pregnant', () => {
    expect(mealWindow({ sleep: win(), pregnancy: 'trying' })).toBeNull();
    expect(mealWindow({ sleep: win(), pregnancy: 'pregnant' })).toBeNull();
    expect(mealWindow({ sleep: win(), pregnancy: 'off' })).not.toBeNull();
  });

  it('always cites the TRE evidence (no fasting pressure) and the late dinner evidence', () => {
    const ids = mealWindow({ sleep: win() })!.why.map((x) => x.evidence?.id).filter(Boolean);
    expect(ids).toEqual(['res.nutr.late-dinner', 'res.nutr.tre']);
  });
});

describe('logged meals fine-tune', () => {
  it('needs 5 finished days with times', () => {
    expect(mealPattern(days(4, '10:30', '19:00'), TODAY)).toBeNull();
    expect(mealPattern(days(5, '10:30', '19:00'), TODAY)).toMatchObject({ first: 630, last: 1140, days: 5 });
    expect(mealPattern(days(10, '10:30', '19:00', '2026-10-01'), TODAY)).toBeNull(); // days older than 14 are ignored
    expect(mealPattern(days(1, '10:30', '19:00', TODAY), TODAY)).toBeNull(); // today is unfinished
  });

  it('a reliably later first meal moves the start (max 60 min, within 3 h of waking)', () => {
    const w = mealWindow({ sleep: win(), meals: days(10, '10:30', '19:30'), today: TODAY })!;
    expect(w.basis).toBe('pattern');
    expect(w.start).toBe('09:30');
    expect(w.why.some((x) => x.kind === 'pattern')).toBe(true);
    expect(w.lengthMin).toBeGreaterThanOrEqual(RULES.lenMinMin);
  });

  it('a reliably earlier finish moves the end earlier, never later and never below 10 h', () => {
    const w = mealWindow({ sleep: win(), meals: days(10, '08:30', '18:00'), today: TODAY })!;
    expect(w.end).toBe('18:30');
    expect(w.lengthMin).toBeGreaterThanOrEqual(600);
    const late = mealWindow({ sleep: win(), meals: days(10, '08:30', '22:30'), today: TODAY })!;
    expect(late.end).toBe('20:00'); // eating late does not extend the window
    expect(late.basis).toBe('default');
    const tiny = mealWindow({ sleep: win(), meals: days(10, '08:30', '16:00'), today: TODAY })!;
    expect(tiny.lengthMin).toBe(600);
  });

  it('small differences are ignored; night snacks do not count', () => {
    expect(mealWindow({ sleep: win(), meals: days(10, '08:50', '20:00'), today: TODAY })!.basis).toBe('default');
    expect(mealPattern(days(6, '02:00', '19:00'), TODAY)!.first).toBe(780);
  });

  it('the start never exceeds what the end allows', () => {
    const w = mealWindow({ sleep: win(usual('21:00', '07:00')), meals: days(10, '12:00', '18:00'), today: TODAY })!;
    expect(w.lengthMin).toBeGreaterThanOrEqual(0);
    expect(toMin(w.start)).toBeLessThanOrEqual(8 * 60 + 30);
  });
});

describe('evidence ids', () => {
  const items = new Map<string, string>((JSON.parse(readFileSync('docs/evidence/research.json', 'utf8')).items as { id: string; grade: { badge: string } }[]).map((i) => [i.id, i.grade.badge.toLowerCase()]));
  it('exist in docs/evidence with the same level', () => {
    // lutealMeals: the item (fibre) is graded strong, the luteal-phase claim is emerging, exactly as the Nutrition phase tip labels it
    for (const [k, r] of Object.entries(EVIDENCE)) { expect(items.has(r.id), k).toBe(true); if (k !== 'lutealMeals') expect(items.get(r.id), k).toBe(r.level); }
  });
});
