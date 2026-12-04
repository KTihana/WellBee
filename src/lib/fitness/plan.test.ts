import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildModel } from '../cycle.ts';
import type { DnaProfile } from '../dna/types.ts';
import { addDays } from '../recurrence.ts';
import { parseRepRange } from './dna.ts';
import { available, exerciseById } from './library.ts';
import { EVIDENCE, generatePlan, lighterDays, strengthWeekdays, walkWeekdays, type DnaFitness } from './plan.ts';

const mk = (gene: string): { id: string; gene: string; genotype: string; evidence: 'moderate' } => ({ id: gene, gene, genotype: 'AG', evidence: 'moderate' });

describe('generatePlan defaults', () => {
  const p = generatePlan({ goals: [] });
  it('3 strength days of about 40 min plus 2 walks, home dumbbells', () => {
    expect(p.strengthDays).toBe(3);
    expect(p.walkDays).toBe(2);
    expect(p.week.filter((d) => d.kind === 'strength')).toHaveLength(3);
    expect(p.week.filter((d) => d.kind === 'walk')).toHaveLength(2);
    expect(p.week.filter((d) => d.kind === 'rest')).toHaveLength(2);
    for (const s of p.sessions.filter((x) => x.kind === 'strength')) {
      expect(s.minutes).toBeLessThanOrEqual(45);
      expect(s.exercises.length).toBeGreaterThanOrEqual(3);
      for (const x of s.exercises) expect(available(exerciseById(x.exerciseId)!, ['dumbbells'])).toBe(true);
    }
    expect(p.warmUp).toBe(false);
  });
  it('is deterministic', () => { expect(generatePlan({ goals: [] })).toEqual(p); });
  it('uses machines and barbell only at the gym', () => {
    const home = generatePlan({ goals: ['strength'], place: 'home', equipment: ['bands'] });
    for (const s of home.sessions) for (const x of s.exercises) expect(exerciseById(x.exerciseId)!.equipment.every((q) => q === 'bands')).toBe(true);
    const gym = generatePlan({ goals: ['strength'], place: 'gym' });
    expect(gym.sessions.some((s) => s.exercises.some((x) => exerciseById(x.exerciseId)!.equipment.includes('barbell')))).toBe(true);
  });
  it('shorter sessions get fewer exercises; 4 days becomes upper / lower', () => {
    const short = generatePlan({ goals: [], minutes: 25 }).sessions[0].exercises.length;
    const long = generatePlan({ goals: [], minutes: 60 }).sessions[0].exercises.length;
    expect(short).toBeLessThan(long);
    expect(generatePlan({ goals: [], strengthDays: 4 }).sessions.filter((s) => s.kind === 'strength')).toHaveLength(2);
  });
});

describe('DNA inputs', () => {
  it('rep range and warm-up only when the engine exposes them', () => {
    const dna: DnaFitness = { repRange: { min: 5, max: 10, markers: [mk('ACTN3')] }, warmUp: { markers: [mk('COL5A1')] } };
    const p = generatePlan({ goals: [], dna });
    const a = p.sessions[0];
    expect(a.exercises.filter((x) => x.warmUp)).toHaveLength(3);
    const squat = a.exercises.find((x) => !x.warmUp)!;
    expect([squat.repsMin, squat.repsMax]).toEqual([5, 10]);
    expect(p.why.filter((w) => w.kind === 'dna').map((w) => w.key)).toEqual(['repRange', 'warmUp']);
    expect(generatePlan({ goals: [] }).why.some((w) => w.kind === 'dna')).toBe(false);
  });
  it('recovery markers: rest day between hard sessions, at most 3', () => {
    const p = generatePlan({ goals: [], strengthDays: 5, dna: { recovery: { markers: [mk('IL6')] } } });
    const days = p.week.filter((d) => d.kind === 'strength').map((d) => d.day);
    expect(days.length).toBe(3);
    for (let i = 1; i < days.length; i++) expect(days[i] - days[i - 1]).toBeGreaterThan(1);
  });
  it('parseRepRange reads the engine text', () => {
    expect(parseRepRange('8-15 for strength blocks')).toEqual([8, 15]);
    expect(parseRepRange('nonsense')).toBeNull();
  });
});

describe('cycle and pregnancy', () => {
  const TODAY = '2026-11-20';
  const last = addDays(TODAY, -25);
  const model = buildModel([0, 1, 2, 3].map((i) => { const start = addDays(last, -28 * i); return { start, end: addDays(start, 4) }; }), TODAY);
  it('lighterDays reuses phase-plan: late luteal days only, never when paused', () => {
    const l = lighterDays(model, '2026-11-16', TODAY, false);
    expect(Object.keys(l).length).toBeGreaterThan(0);
    expect(Object.values(l).every((r) => r === 'lateLuteal')).toBe(true);
    expect(lighterDays(model, '2026-11-16', TODAY, true)).toEqual({});
  });
  it('lighter days flag strength sessions with a cycle Why?', () => {
    const p = generatePlan({ goals: [], lighter: { 0: 'lateLuteal', 1: 'lateLuteal' } });
    expect(p.week[0].lighter?.evidence).toEqual(EVIDENCE.lighter);
    expect(p.week[1].lighter).toBeUndefined(); // day 1 is not a strength day
    expect(p.why.some((w) => w.kind === 'cycle')).toBe(true);
  });
  it('pregnancy: no lying on the back, at most 3 days, no cycle flags', () => {
    const p = generatePlan({ goals: ['strength'], strengthDays: 5, pregnant: true, lighter: { 0: 'lateLuteal' } });
    expect(p.strengthDays).toBe(3);
    for (const s of p.sessions) for (const x of s.exercises) expect(['dead-bug', 'glute-bridge', 'hip-thrust']).not.toContain(x.exerciseId);
    expect(p.why.some((w) => w.kind === 'pregnancy')).toBe(true);
    expect(p.week.some((w) => w.lighter)).toBe(false);
  });
});

describe('week layout', () => {
  it('spreads days', () => {
    expect(strengthWeekdays(3, false)).toEqual([0, 2, 4]);
    expect(walkWeekdays(2, [0, 2, 4])).toEqual([3, 6]);
    expect(walkWeekdays(9, [0, 2, 4])).toHaveLength(4);
  });
});

describe('evidence ids', () => {
  const j = (f: string) => JSON.parse(readFileSync(`docs/evidence/${f}.json`, 'utf8'));
  const grade = new Map<string, string>();
  for (const i of [...j('baseline').items, ...j('research').items, ...(Array.isArray(j('baseline').pregnancyOverrides) ? j('baseline').pregnancyOverrides : Object.values(j('baseline').pregnancyOverrides).flat())] as { id: string; grade?: string | { badge: string } }[]) if (i.grade) grade.set(i.id, (typeof i.grade === 'string' ? i.grade : i.grade.badge).toLowerCase());
  it('every id is a real entry with the same grade', () => {
    for (const [k, r] of Object.entries(EVIDENCE)) { expect(grade.has(r.id), k).toBe(true); expect(grade.get(r.id), k).toBe(r.level); }
  });
});
