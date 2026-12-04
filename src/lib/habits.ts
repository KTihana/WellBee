import type { DateKey } from './db/entities.ts';
import type { HabitCategory, HabitEntry, HabitKind } from './db/habit-entities.ts';

/** Habits (pure): what can be logged, the smart defaults, remembering her last choice, and the day summary for the chips. */

/** Chip order on Today. */
export const HABIT_KINDS: readonly HabitKind[] = ['cannabis', 'alcohol', 'caffeine', 'painkiller', 'screens', 'tag'];
export const SUBS: Record<HabitKind, readonly string[]> = {
  cannabis: ['smoke', 'vape', 'edible'],
  alcohol: [],
  caffeine: ['coffee', 'tea', 'energy'],
  painkiller: ['ibuprofen', 'paracetamol', 'antihistamine', 'other'],
  screens: [],
  tag: ['travel', 'sick', 'party', 'exam', 'nightShift', 'other'],
};
export const AMOUNTS = ['little', 'usual', 'lot'] as const;
export type Amount = (typeof AMOUNTS)[number];
export const CATEGORY: Record<HabitKind, HabitCategory> = { cannabis: 'private', alcohol: 'private', caffeine: 'general', painkiller: 'otc', screens: 'general', tag: 'general' };

/** A day with one of these tags is left out of the Patterns, so a trip or a fever does not skew them. */
export const ODD_DAY_TAGS: readonly string[] = ['travel', 'sick', 'party', 'exam', 'nightShift', 'other'];

export type HabitDraft = Pick<HabitEntry, 'kind' | 'sub' | 'amount' | 'count' | 'dose'>;

/** The values a one-tap log starts with: the last choice of this kind (cannabis, caffeine, painkiller), else the plain default. */
export function defaultDraft(kind: HabitKind, history: readonly HabitEntry[]): HabitDraft {
  const last = [...history].filter((h) => h.kind === kind && !h.deletedAt).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).pop();
  switch (kind) {
    case 'cannabis': return { kind, sub: last?.sub ?? 'smoke', amount: last?.amount ?? 'usual' };
    case 'alcohol': return { kind, count: 1 };
    case 'caffeine': return { kind, sub: last?.sub ?? 'coffee' };
    case 'painkiller': return { kind, sub: last?.sub ?? 'ibuprofen', ...(last?.dose ? { dose: last.dose } : {}) };
    default: return { kind };
  }
}

/** The number a chip shows when something is logged that day: drinks for alcohol, else how many were logged. 0 = nothing. */
export function chipCount(kind: HabitKind, today: readonly HabitEntry[]): number {
  const l = today.filter((h) => h.kind === kind && !h.deletedAt);
  return kind === 'alcohol' ? l.reduce((a, h) => a + (h.count ?? 1), 0) : l.length;
}

export const entriesOn = (list: readonly HabitEntry[], date: DateKey): HabitEntry[] =>
  list.filter((h) => h.date === date && !h.deletedAt).sort((a, b) => a.time.localeCompare(b.time) || a.createdAt.localeCompare(b.createdAt));

/** Entries grouped by day, newest day first (the history list). */
export function byDay(list: readonly HabitEntry[], days: number, today: DateKey): { date: DateKey; entries: HabitEntry[] }[] {
  const from = new Date(`${today}T12:00:00`); from.setDate(from.getDate() - days + 1);
  const fromKey = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-${String(from.getDate()).padStart(2, '0')}`;
  const m = new Map<DateKey, HabitEntry[]>();
  for (const h of list) if (!h.deletedAt && h.date >= fromKey && h.date <= today) m.set(h.date, [...(m.get(h.date) ?? []), h]);
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([date, e]) => ({ date, entries: entriesOn(e, date) }));
}

/** Pregnancy mode Trying / Pregnant: a gentle sourced line under cannabis and alcohol entries. NHS pages checked 2026-11-13. */
export const PREGNANCY_NOTE_KINDS: readonly HabitKind[] = ['cannabis', 'alcohol'];
export const PREGNANCY_SOURCES: Record<'alcohol' | 'cannabis', { label: string; url: string }> = {
  alcohol: { label: 'NHS: drinking alcohol while pregnant', url: 'https://www.nhs.uk/pregnancy/keeping-well/drinking-alcohol-while-pregnant/' },
  cannabis: { label: 'NHS: illegal drugs in pregnancy', url: 'https://www.nhs.uk/pregnancy/keeping-well/illegal-drugs/' },
};
export const showPregnancyNote = (kind: HabitKind, mode: string): boolean => mode !== 'off' && PREGNANCY_NOTE_KINDS.includes(kind);

/** Doctor report: the painkillers and OTC medicines she took inside the period, one line per medicine. Private habits never get here. */
export interface MedicationLine { sub: string; times: number; lastDate: DateKey; dose?: string }
export function medicationsIn(list: readonly HabitEntry[], from: DateKey, to: DateKey): MedicationLine[] {
  const m = new Map<string, HabitEntry[]>();
  for (const h of list) if (!h.deletedAt && h.category === 'otc' && h.date >= from && h.date <= to) m.set(h.sub ?? 'other', [...(m.get(h.sub ?? 'other') ?? []), h]);
  return [...m.entries()].map(([sub, l]) => {
    const last = [...l].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).pop()!;
    return { sub, times: l.length, lastDate: last.date, ...(last.dose ? { dose: last.dose } : {}) };
  }).sort((a, b) => b.times - a.times || a.sub.localeCompare(b.sub));
}
