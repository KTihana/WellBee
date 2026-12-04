import type { RestoreSkipped } from '../db/backup.ts';

export interface RestoreSummary { skipped: number; stores: string[]; records: number }

/** What a restore left out, in one place for the UI: total items skipped, unknown stores, unreadable records. */
export function restoreSummary(s?: RestoreSkipped): RestoreSummary {
  const stores = s?.stores ?? [];
  const records = s?.records ?? 0;
  return { skipped: stores.length + records, stores, records };
}
