import type { DateKey, Reflection } from '../db/entities.ts';

/**
 * The personal weekly reflection: six warm statements, each answered Strongly disagree .. Strongly agree (0-4). It is NOT a score and is never shown as a number:
 * the answers are kept as they were given and turned into a few neutral words. "Feeling less than good sometimes is okay" is the point (docs/mind-sources.md, principle
 * "no scores on personal wellbeing"). The only internal use of the values besides the words is the gentle support line for the hardest weeks.
 */
export const STATEMENTS = [
  { id: 'calm', reverse: false },
  { id: 'energy', reverse: false },
  { id: 'sleep', reverse: false },
  { id: 'connected', reverse: false },
  { id: 'worries', reverse: true },
  { id: 'kind', reverse: false },
] as const;
export type StatementId = (typeof STATEMENTS)[number]['id'];
const MAX = 4;

export const buildReflection = (date: DateKey, answers: readonly number[]): Omit<Reflection, 'id' | 'createdAt' | 'updatedAt'> => ({ date, answers: [...answers] });

/** How heavy an answer is, 0 (easy) .. 4 (heavy): the reverse-worded statement counts the other way round. Internal. */
const heaviness = (i: number, v: number): number => (STATEMENTS[i].reverse ? v : MAX - v);

/** The week in one word, internal: feeds the opening sentence and the support line. */
export type WeekBand = 'lighter' | 'steady' | 'mixed' | 'heavier' | 'hard';
export function bandOf(answers: readonly number[]): WeekBand {
  const h = STATEMENTS.reduce((s, _, i) => s + heaviness(i, answers[i] ?? 2), 0) / (STATEMENTS.length * MAX); // 0 light .. 1 heavy
  return h <= 0.2 ? 'lighter' : h <= 0.4 ? 'steady' : h <= 0.6 ? 'mixed' : h <= 0.75 ? 'heavier' : 'hard';
}
/** The hardest band gets the gentle support line (and nothing else changes). */
export const isLowestBand = (answers: readonly number[]): boolean => bandOf(answers) === 'hard';

export interface Reading { band: WeekBand; heavy?: StatementId; bright?: StatementId }
/** What to say: the week's band, the statement that weighed most (answered towards heavy) and one that went okay (answered towards easy), when there are such. */
export function readingOf(answers: readonly number[]): Reading {
  const hv = STATEMENTS.map((s, i) => ({ id: s.id, h: heaviness(i, answers[i] ?? 2) }));
  const worst = [...hv].sort((a, b) => b.h - a.h)[0];
  const heavy = worst.h >= 3 ? worst.id : undefined;
  const best = hv.filter((x) => x.id !== heavy).sort((a, b) => a.h - b.h)[0];
  return { band: bandOf(answers), ...(heavy ? { heavy } : {}), ...(best.h <= 1 ? { bright: best.id } : {}) };
}
