import type { Checkup, DateKey } from './db/entities.ts';
import type { TeethLogEntry } from './db/teeth-entities.ts';
import { repos } from './db/repos.ts';
import { teethForReport, type GumCheck, type TeethReport, type Replacement, type SkipRow, type Tick, type Visit } from './teeth.ts';

export interface TeethRecords { ticks: Tick[]; skips: SkipRow[]; checks: GumCheck[]; visits: Visit[]; recallMonths?: number; replacements: Replacement[] }

/** The Teeth rows and the dentist Check-up as the plain records `teethForReport` takes (deleted rows left out). */
export function teethRecords(rows: readonly TeethLogEntry[], checkups: readonly Checkup[]): TeethRecords {
  const live = rows.filter((e) => !e.deletedAt);
  const ticks = live.filter((e) => e.kind === 'tick' && e.date && e.at && e.step && e.slot).map((e) => ({ date: e.date!, at: e.at!, step: e.step!, slot: e.slot!, seconds: e.seconds, bleeding: e.bleeding }));
  const skips = live.filter((e) => e.kind === 'skipstep' && e.date && e.step && e.slot).map((e) => ({ date: e.date!, slot: e.slot!, step: e.step! }));
  const checks = live.filter((e) => e.kind === 'gum' && e.date).map((e) => ({ date: e.date!, chips: e.chips ?? [] }));
  const replacements = live.filter((e) => e.kind === 'replace' && e.date && e.at && e.productId).map((e) => ({ date: e.date!, at: e.at!, productId: e.productId!, type: e.productType }));
  const dentist = checkups.find((c) => c.specialty === 'dentist' && !c.deletedAt);
  return { ticks, skips, checks, visits: dentist?.lastDate ? [{ date: dentist.lastDate, nextDue: dentist.nextDue }] : [], recallMonths: dentist?.everyMonths, replacements };
}

/** Reads the Teeth records and the dentist Check-up, then `teethForReport` sums them up for the doctor report. Needs an unlocked session. */
export async function loadTeethForReport(range: { from: DateKey; to: DateKey }): Promise<TeethReport> {
  const [rows, checkups] = await Promise.all([repos.teethLog.all(), repos.checkups.all()]);
  return teethForReport(range, teethRecords(rows, checkups));
}
