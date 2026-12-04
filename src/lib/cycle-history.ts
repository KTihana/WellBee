import type { CycleModel } from './cycle.ts';
import type { CycleDay, DateKey } from './db/entities.ts';
import { addDays, parseDate } from './recurrence.ts';

/**
 * Past cycles, one record per logged period start (newest first). Pure; also the data source for the PDF export (see `cycleHistory`).
 * A cycle runs from a period start to the day before the next one. `cycleLength` is set only for a finished, plausible cycle (15..60 days).
 */
export interface CycleRecord {
  start: DateKey;
  /** last day of bleeding (logged end, or the model's estimate while it is not logged) */
  periodEnd: DateKey;
  /** days of bleeding, only when the end was logged (or the period is over) */
  periodLength?: number;
  /** this is the cycle she is in now */
  current: boolean;
  cycleLength?: number;
  /** average flow level (1-4, one decimal) over the period days she logged flow for */
  avgFlow?: number;
  peakFlow?: 1 | 2 | 3 | 4;
  /** average cramp severity (0 none .. 4 severe, one decimal) over the days she answered; the old "cramps" symptom tick counts as moderate */
  avgCramps?: number;
  peakCramps?: 0 | 1 | 2 | 3 | 4;
  /** the flow colour logged most during the period, and the colour of the last logged day when that differs ("mostly dark red; brown at the end") */
  flowColour?: NonNullable<CycleDay['flowColour']>;
  flowColourEnd?: NonNullable<CycleDay['flowColour']>;
  /** up to 3 most-logged symptom keys of the whole cycle, most frequent first */
  topSymptoms: string[];
}

const dd = (a: DateKey, b: DateKey) => parseDate(a) - parseDate(b);

export function cycleHistory(model: CycleModel, days: Pick<CycleDay, 'date' | 'flow' | 'flowColour' | 'cramps' | 'symptoms'>[]): CycleRecord[] {
  const out: CycleRecord[] = [];
  model.periods.forEach((p, i) => {
    const next = model.starts[i + 1];
    const last = next ? addDays(next, -1) : model.today > p.start ? model.today : p.start;
    const inCycle = days.filter((d) => d.date >= p.start && d.date <= last);
    const flows = inCycle.filter((d) => d.flow && d.date <= p.end).map((d): number => d.flow!);
    const cramps = inCycle.flatMap((d): number[] => (d.cramps !== undefined ? [d.cramps] : d.symptoms.includes('cramps') ? [2] : []));
    const coloured = inCycle.filter((d) => d.flowColour && d.date <= p.end).sort((x, y) => x.date.localeCompare(y.date));
    const byColour = new Map<string, number>();
    for (const d of coloured) byColour.set(d.flowColour!, (byColour.get(d.flowColour!) ?? 0) + 1);
    const mostColour = [...byColour.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] as CycleRecord['flowColour'];
    const lastColour = coloured[coloured.length - 1]?.flowColour;
    const count = new Map<string, number>();
    for (const d of inCycle) for (const s of new Set(d.symptoms)) count.set(s, (count.get(s) ?? 0) + 1);
    const top = [...count.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 3).map(([k]) => k);
    const gap = next ? dd(next, p.start) : undefined;
    out.push({
      start: p.start,
      periodEnd: p.end,
      periodLength: p.logged || !p.ongoing ? dd(p.end, p.start) + 1 : undefined,
      current: !next,
      cycleLength: gap !== undefined && gap >= 15 && gap <= 60 ? gap : undefined,
      avgFlow: flows.length ? Math.round((flows.reduce((a, b) => a + b, 0) / flows.length) * 10) / 10 : undefined,
      peakFlow: flows.length ? (Math.max(...flows) as 1 | 2 | 3 | 4) : undefined,
      avgCramps: cramps.length ? Math.round((cramps.reduce((a, b) => a + b, 0) / cramps.length) * 10) / 10 : undefined,
      peakCramps: cramps.length ? (Math.max(...cramps) as 0 | 1 | 2 | 3 | 4) : undefined,
      flowColour: mostColour,
      flowColourEnd: lastColour && lastColour !== mostColour ? lastColour : undefined,
      topSymptoms: top,
    });
  });
  return out.reverse();
}

export interface HistorySummary {
  cycles: number;
  avgCycle?: number;
  avgPeriod?: number;
  shortest?: { days: number; start: DateKey };
  longest?: { days: number; start: DateKey };
}

/** Averages (whole days) and the shortest / longest finished cycle. Needs at least one finished cycle for the cycle figures. */
export function summarizeHistory(records: CycleRecord[]): HistorySummary {
  const cyc = records.filter((r) => r.cycleLength !== undefined);
  const per = records.filter((r) => r.periodLength !== undefined);
  const avg = (n: number[]) => Math.round(n.reduce((a, b) => a + b, 0) / n.length);
  const sorted = [...cyc].sort((a, b) => a.cycleLength! - b.cycleLength! || b.start.localeCompare(a.start));
  const pick = (r?: CycleRecord) => (r ? { days: r.cycleLength!, start: r.start } : undefined);
  return {
    cycles: cyc.length,
    avgCycle: cyc.length ? avg(cyc.map((r) => r.cycleLength!)) : undefined,
    avgPeriod: per.length ? avg(per.map((r) => r.periodLength!)) : undefined,
    shortest: pick(sorted[0]),
    longest: pick(sorted[sorted.length - 1]),
  };
}
