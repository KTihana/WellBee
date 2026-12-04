import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildModel, type PeriodSpan } from './cycle.ts';
import { cycleFlags, type FlagDay } from './cycleFlags.ts';
import { addDays } from './recurrence.ts';

const TODAY = '2026-11-09';
/** Periods ending 5 days after each start; `gaps` are the days between the starts, newest start `last` days before today. */
function hist(gaps: number[], last = 10, len = 5): PeriodSpan[] {
  let s = addDays(TODAY, -last); const out: PeriodSpan[] = [{ start: s, end: addDays(s, len - 1) }];
  for (const g of [...gaps].reverse()) { s = addDays(s, -g); out.unshift({ start: s, end: addDays(s, len - 1) }); }
  return out;
}
const kinds = (periods: PeriodSpan[], days: FlagDay[] = [], pregnant = false) => cycleFlags(buildModel(periods, TODAY), days, { pregnant }).map((f) => f.kind);
const run = (p: PeriodSpan, n: number, f: (i: number) => Partial<FlagDay>): FlagDay[] => Array.from({ length: n }, (_, i) => ({ date: addDays(p.start, i), symptoms: [], ...f(i) }));

describe('cycle flags', () => {
  it('thresholds follow the cited sources (FIGO 2018, ACOG CO 651)', async () => {
    const { SHORT_CYCLE_DAYS, LONG_CYCLE_DAYS, MISSED_AFTER_DAYS } = await import('./cycleFlags.ts');
    expect([SHORT_CYCLE_DAYS, LONG_CYCLE_DAYS, MISSED_AFTER_DAYS]).toEqual([24, 38, 90]);
  });
  it('the flag evidence ids exist in docs/evidence/research.json', () => {
    const card = readFileSync('src/features/cycle/FlagsCard.tsx', 'utf8');
    const refs = [...card.matchAll(/ref: '(res\.cycle\.[\w-]+)'/g)].map((m) => m[1]);
    const ids = new Set((JSON.parse(readFileSync('docs/evidence/research.json', 'utf8')) as { items: { id: string }[] }).items.map((i) => i.id));
    expect(refs.sort()).toEqual(['res.cycle.dysmenorrhea', 'res.cycle.figo-normal', 'res.cycle.vital-sign']);
    for (const r of refs) expect(ids.has(r)).toBe(true);
  });

  it('stays quiet for regular cycles and with no data', () => {
    expect(kinds(hist([28, 29, 27, 28]))).toEqual([]);
    expect(kinds([])).toEqual([]);
    expect(kinds(hist([]))).toEqual([]);
  });

  it('irregular: a wide spread over 3+ cycles', () => {
    const f = cycleFlags(buildModel(hist([24, 39, 27, 36]), TODAY), []);
    expect(f.map((x) => x.kind)).toEqual(['irregular']);
    expect(f[0]).toMatchObject({ reason: 'spread', facts: { min: 24, max: 39 } });
  });
  it('irregular: spread of exactly 8 is fine, 9 is not', () => {
    expect(kinds(hist([28, 36, 30]))).toEqual([]);
    expect(kinds(hist([28, 37, 30]))).toEqual(['irregular']);
  });
  it('irregular: two of the last three cycles short or long', () => {
    expect(cycleFlags(buildModel(hist([22, 23]), TODAY), [])[0]).toMatchObject({ kind: 'irregular', reason: 'short' });
    expect(cycleFlags(buildModel(hist([39, 41]), TODAY), [])[0]).toMatchObject({ kind: 'irregular', reason: 'long' });
    expect(kinds(hist([22, 28]))).toEqual([]); // one short cycle alone is normal
    expect(kinds(hist([28, 36]))).toEqual([]);
    expect(kinds(hist([24, 28]))).toEqual([]); // 24 and 38 are still inside the FIGO range
    expect(kinds(hist([38, 38]))).toEqual([]);
    expect(kinds(hist([23, 23]))).toEqual(['irregular']);
    expect(kinds(hist([39, 39]))).toEqual(['irregular']);
  });
  it('irregular: a double entry (3-day gap) is ignored', () => {
    expect(kinds(hist([28, 3, 28, 29]))).toEqual([]);
  });

  it('missed: more than 90 days since the last start, never while pregnant', () => {
    const f = cycleFlags(buildModel(hist([28, 28], 91), TODAY), []);
    expect(f.map((x) => x.kind)).toEqual(['missed']);
    expect(f[0].facts.days).toBe(91);
    expect(kinds(hist([28, 28], 90))).toEqual([]);
    expect(kinds(hist([28, 28], 91), [], true)).toEqual([]);
  });

  it('heavy: very heavy flow on 2 days of a period; suggests a ferritin test', () => {
    const p = hist([28, 28, 28]);
    const last = p[p.length - 1];
    const f = cycleFlags(buildModel(p, TODAY), run(last, 3, (i) => (i < 2 ? { flow: 4 } : { flow: 2 })));
    expect(f).toEqual([{ kind: 'heavy', reason: 'flow', facts: {}, suggestLab: 'ferritin' }]);
    expect(kinds(p, run(last, 3, (i) => (i === 0 ? { flow: 4 } : { flow: 3 })))).toEqual([]);
  });
  it('heavy: a period longer than 7 days, or an unfinished one that is still going', () => {
    const f = cycleFlags(buildModel(hist([28, 28, 28], 10, 9), TODAY), []);
    expect(f[0]).toMatchObject({ kind: 'heavy', reason: 'length', facts: { periodDays: 9 }, suggestLab: 'ferritin' });
    expect(kinds(hist([28, 28, 28], 10, 7))).toEqual([]);
    const open = [...hist([28, 28]).slice(0, -1), { start: addDays(TODAY, -9) }];
    expect(kinds(open)).toEqual(['heavy']); // day 10 of a period that is still open
  });
  it('heavy: only the last 3 periods count', () => {
    const p = hist([28, 28, 28, 28]);
    expect(kinds(p, run(p[1], 4, () => ({ flow: 4 })))).toEqual([]);
    expect(kinds(p, run(p[2], 4, () => ({ flow: 4 })))).toEqual(['heavy']);
  });

  it('pain: cramps on most days of 2+ recent periods, together with heavy flow', () => {
    const p = hist([28, 28, 28]);
    const cramps = [p[2], p[3]].flatMap((x) => run(x, 5, (i) => (i < 4 ? { symptoms: ['cramps'], flow: i < 2 ? 4 : 2 } : {})));
    expect(kinds(p, cramps)).toEqual(['heavy', 'pain']);
  });
  it('pain: needs the heavy flag, enough cramp days and 2 periods', () => {
    const p = hist([28, 28, 28]);
    const only = [p[2], p[3]].flatMap((x) => run(x, 5, (i) => (i < 4 ? { symptoms: ['cramps'] } : {})));
    expect(kinds(p, only)).toEqual([]); // no heavy flow
    const one = [...run(p[3], 5, (i) => (i < 4 ? { symptoms: ['cramps'], flow: i < 2 ? 4 : 2 } : {}))];
    expect(kinds(p, one)).toEqual(['heavy']); // just one painful period
    const few = [p[2], p[3]].flatMap((x) => run(x, 5, (i) => (i < 2 ? { symptoms: ['cramps'], flow: 4 } : {})));
    expect(kinds(p, few)).toEqual(['heavy']); // 2 of 5 days is not "most"
  });

  it('nothing fires in pregnancy mode', () => {
    expect(kinds(hist([24, 39, 27, 36], 70), [], true)).toEqual([]);
  });
  it('flags can fire together, in a fixed order', () => {
    expect(kinds(hist([24, 39, 27, 36], 95, 9))).toEqual(['missed', 'irregular', 'heavy']);
  });
});
