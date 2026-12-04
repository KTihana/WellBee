import { describe, expect, it } from 'vitest';
import { addDays } from './recurrence.ts';
import { gumSymptoms, ageDays, avgIntervalDays, monthsOf, replacementDates, adherence, bleedingTrend, groupOf, weeks, brushDue, defaultRoutine, dentistDue, persistentBleeding, slotAt, slotDone, stepsOf, teethForReport, tickedOn, type Tick } from './teeth.ts';

const T = '2026-11-13';
const tick = (date: string, slot: Tick['slot'], step: Tick['step']): Tick => ({ date, at: `${date}T20:00:00Z`, slot, step });

describe('routine defaults', () => {
  it('has the sourced shape: evening cleans between teeth first, mouthwash is away from brushing', () => {
    const r = defaultRoutine();
    expect(r.am).toEqual(['brush', 'tongue']);
    expect(r.pm).toEqual(['interdental', 'brush', 'tongue']);
    expect(r.mid).toEqual(['mouthwash', 'salt']);
    expect(r.am.concat(r.pm)).not.toContain('mouthwash');
  });
  it('uses the default until edited, drops unknown ids and duplicates', () => {
    expect(stepsOf('am')).toEqual(['brush', 'tongue']);
    expect(stepsOf('am', ['tongue', 'tongue', 'bogus', 'brush'])).toEqual(['tongue', 'brush']);
    expect(stepsOf('pm', [])).toEqual([]);
  });
  it('picks the slot by the hour', () => { expect([slotAt(7), slotAt(13), slotAt(21)]).toEqual(['am', 'mid', 'pm']); });
});

describe('log storage view', () => {
  it('ticked keys per day and slot completion (optional steps never block)', () => {
    const ticks = [tick(T, 'pm', 'brush'), tick(T, 'pm', 'interdental'), tick('2026-11-12', 'pm', 'tongue')];
    const t = tickedOn(ticks, T);
    expect([...t].sort()).toEqual(['pm:brush', 'pm:interdental']);
    expect(slotDone(['interdental', 'brush', 'tongue'], t, 'pm')).toBe(false);
    expect(slotDone(['interdental', 'brush'], t, 'pm')).toBe(true);
    expect(slotDone(['mouthwash', 'salt'], new Set(), 'mid')).toBe(false);
    expect(slotDone(['mouthwash', 'salt'], new Set(['mid:salt']), 'mid')).toBe(true);
  });
  it('counts adherence in a range', () => {
    const ticks = [tick(T, 'am', 'brush'), tick(T, 'pm', 'brush'), tick(T, 'pm', 'interdental'), tick(addDays(T, -1), 'pm', 'brush'), tick(addDays(T, -40), 'pm', 'brush')];
    const a = adherence(ticks, addDays(T, -6), T);
    expect(a).toMatchObject({ days: 7, brush: 2, interdental: 1, brushedTwice: 1, eveningBrush: 2, tongue: 0 });
  });
});

/** one answered tick per day, on the step and slot given, `from..to` days from today */
const answers = (from: number, to: number, f: (i: number) => Tick['bleeding'], step: Tick['step'] = 'brush', slot: Tick['slot'] = 'pm'): Tick[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ ...tick(addDays(T, from + i), slot, step), bleeding: f(i) }));

describe('bleeding per step', () => {
  it('says nothing with too few answers', () => { expect(bleedingTrend(answers(-3, 0, () => 'lot'), T).trend).toBeNull(); });
  it('a skipped answer is unknown, not none', () => {
    const skipped = Array.from({ length: 28 }, (_, i) => tick(addDays(T, -27 + i), 'pm', 'brush'));
    const w = weeks(skipped, T);
    expect(w.every((x) => x.answered === 0 && x.bleeding === 0)).toBe(true);
    expect(bleedingTrend(skipped, T).trend).toBeNull();
    expect(weeks([...skipped.slice(0, 1), ...answers(0, 0, () => 'none')], T).at(-1)).toMatchObject({ answered: 1, bleeding: 0 });
  });
  it('better when bleeding drops, worse when it rises, steady otherwise', () => {
    const better = [...answers(-27, -14, () => 'little'), ...answers(-13, 0, (i) => (i < 3 ? 'little' : 'none'))];
    expect(bleedingTrend(better, T).trend).toBe('better');
    const worse = [...answers(-27, -14, () => 'none'), ...answers(-13, 0, () => 'lot')];
    expect(bleedingTrend(worse, T).trend).toBe('worse');
    expect(bleedingTrend(answers(-27, 0, (i) => (i % 2 ? 'little' : 'none')), T).trend).toBe('steady');
  });
  it('keeps the trend apart for morning brushing, evening brushing and between the teeth', () => {
    const ticks = [...answers(-27, 0, () => 'little', 'brush', 'am'), ...answers(-27, -14, () => 'little', 'interdental'), ...answers(-13, 0, () => 'none', 'interdental')];
    expect(groupOf({ step: 'brush', slot: 'am' })).toBe('brushAm');
    expect(groupOf({ step: 'brush', slot: 'pm' })).toBe('brushPm');
    expect(groupOf({ step: 'tongue', slot: 'pm' })).toBeNull();
    expect(bleedingTrend(ticks, T, 'interdental').trend).toBe('better');
    expect(bleedingTrend(ticks, T, 'brushAm').trend).toBe('steady');
    expect(bleedingTrend(ticks, T, 'brushPm').trend).toBeNull();
  });
  it('knows if the teeth were cleaned in between on 4+ days a week', () => {
    const ticks = Array.from({ length: 14 }, (_, i) => tick(addDays(T, -i), 'pm', 'interdental'));
    expect(bleedingTrend(ticks, T).cleaned).toBe(true);
    expect(bleedingTrend(ticks.slice(0, 5), T).cleaned).toBe(false);
  });
  it('flags bleeding that persists over two windows despite regular cleaning between the teeth, not a short spell or irregular cleaning', () => {
    const between = (n: number) => Array.from({ length: n }, (_, i) => tick(addDays(T, -i), 'pm', 'interdental'));
    const bleedy = answers(-27, 0, () => 'little');
    expect(persistentBleeding([...bleedy, ...between(14)], T)).toBe(true);
    expect(persistentBleeding([...bleedy, ...between(5)], T)).toBe(false);
    expect(persistentBleeding([...answers(-13, 0, () => 'little'), ...between(14)], T)).toBe(false);
    expect(persistentBleeding([...answers(-27, -14, () => 'little'), ...answers(-13, 0, () => 'none'), ...between(14)], T)).toBe(false);
  });
});

describe('dentist due', () => {
  it('is unknown without a visit or an interval', () => {
    expect(dentistDue([], 12, T).status).toBe('unknown');
    const d = dentistDue([{ date: '2026-01-10' }], undefined, T); expect(d.status).toBe('unknown'); expect(d.nextDue).toBeUndefined();
  });
  it('adds the interval to the last visit', () => {
    const v = [{ date: '2026-01-10' }, { date: '2025-01-10' }];
    expect(dentistDue(v, 12, T)).toMatchObject({ nextDue: '2027-01-10', status: 'ok' });
    expect(dentistDue(v, 12, '2026-12-20').status).toBe('soon');
    expect(dentistDue(v, 6, T)).toMatchObject({ nextDue: '2026-07-10', status: 'due' });
  });
  it('the date the dentist gave wins', () => { expect(dentistDue([{ date: '2026-01-10', nextDue: '2026-12-01' }], 24, T)).toMatchObject({ nextDue: '2026-12-01', status: 'soon' }); });
});

describe('brush and report', () => {
  it('reminds 3 months after the brush was new', () => {
    expect(brushDue(undefined, T).status).toBe('new');
    expect(brushDue('2026-08-13', T).status).toBe('due');
    expect(brushDue('2026-09-13', T).status).toBe('ok');
  });
  it('teethForReport sums it up, with bleeding per step and the chips', () => {
    const ticks = [tick(T, 'am', 'brush'), ...answers(-27, 0, () => 'little', 'interdental'), ...answers(-27, 0, () => 'none', 'brush', 'am')];
    const r = teethForReport({ from: addDays(T, -29), to: T }, { ticks, checks: [{ date: T, chips: ['tender', 'swollen'] }, { date: addDays(T, -1), chips: ['tender'] }], visits: [{ date: '2026-05-01' }], recallMonths: 12 });
    expect(r.adherence.interdental).toBe(28);
    expect(r.bleeding).toMatchObject({ answered: 56, bleeding: 28, lot: 0, trend: 'steady' });
    expect(r.bleeding.byGroup.interdental).toMatchObject({ answered: 28, bleeding: 28 });
    expect(r.bleeding.byGroup.brushAm).toMatchObject({ answered: 28, bleeding: 0 });
    expect(r.bleeding.byGroup.brushPm.answered).toBe(0);
    expect(r.chips).toEqual({ tender: 2, swollen: 1, taste: 0, sensitive: 0 });
    expect(r.lastVisit?.date).toBe('2026-05-01');
    expect(r.nextDue).toBe('2027-05-01');
  });
});

describe('product age and replacements', () => {
  it('age is whole days since the product was new', () => {
    expect(ageDays('2026-11-13', T)).toBe(0);
    expect(ageDays('2026-10-10', T)).toBe(34);
    expect(ageDays('2026-11-20', T)).toBe(0); // never negative
    expect(ageDays(undefined, T)).toBeUndefined();
  });
  it('lists a product\'s replacement dates newest first and averages the gaps', () => {
    const ev = (d: string, id = 'b1') => ({ date: d, at: `${d}T08:00:00Z`, productId: id, type: 'brush' });
    const events = [ev('2026-02-12'), ev('2026-08-01', 'b2'), ev('2026-05-01'), ev('2026-07-12')];
    expect(replacementDates(events, 'b1')).toEqual(['2026-07-12', '2026-05-01', '2026-02-12']);
    expect(avgIntervalDays(['2026-07-12', '2026-05-01', '2026-02-12'])).toBeCloseTo((150) / 2, 0); // 150 days over two gaps
    expect(avgIntervalDays(['2026-07-12'])).toBeNull();
    expect(avgIntervalDays([])).toBeNull();
    expect(monthsOf(75)).toBe(2.5);
    expect(monthsOf(91)).toBe(3);
    expect(monthsOf(2)).toBe(0.5);
  });
  it('the report carries the last brush replacement and the average gap', () => {
    const rep = teethForReport({ from: addDays(T, -29), to: T }, { ticks: [], checks: [], visits: [], replacements: [
      { date: '2026-05-01', at: '', productId: 'b1', type: 'brush' }, { date: '2026-07-15', at: '', productId: 'b1', type: 'brush' }, { date: '2026-11-03', at: '', productId: 'b1', type: 'brush' }, { date: '2026-11-01', at: '', productId: 'f1', type: 'floss' }] });
    expect(rep.brush.count).toBe(3);
    expect(rep.brush.last).toBe('2026-11-03');
    expect(rep.brush.avgDays).toBeCloseTo(((Date.parse('2026-11-03') - Date.parse('2026-05-01')) / 864e5) / 2, 5);
  });
});

describe('gum symptoms lately', () => {
  const ck = (date: string, ...chips: ('swollen' | 'tender' | 'taste' | 'sensitive')[]) => ({ date, chips });
  it('counts the days each chip was ticked in the last 14 days, in chip order', () => {
    const r = gumSymptoms([ck(T, 'tender', 'swollen'), ck(addDays(T, -3), 'swollen'), ck(addDays(T, -13), 'tender')], T);
    expect(r).toEqual([{ chip: 'swollen', days: 2 }, { chip: 'tender', days: 2 }]);
  });
  it('leaves out older days and chips never ticked; nothing ticked is an empty list', () => {
    expect(gumSymptoms([ck(addDays(T, -14), 'swollen')], T)).toEqual([]);
    expect(gumSymptoms([ck(T)], T)).toEqual([]);
    expect(gumSymptoms([], T)).toEqual([]);
  });
  it('a day counted once even if recorded twice; future days ignored', () => {
    expect(gumSymptoms([ck(T, 'taste'), ck(T, 'taste'), ck(addDays(T, 1), 'taste')], T)).toEqual([{ chip: 'taste', days: 1 }]);
  });
});
