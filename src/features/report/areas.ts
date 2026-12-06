import { addMonthsKey } from '../../lib/checkups.ts';
import type { DateKey } from '../../lib/db/entities.ts';

/** Doctor report period: 1 / 3 / 12 months, everything, or a custom range. */
export type ReportPeriod = { kind: 'm1' | 'm3' | 'm12' | 'all' } | { kind: 'custom'; from: DateKey; to: DateKey };
export const PERIOD_KINDS = ['m1', 'm3', 'm12', 'all', 'custom'] as const;

const INSTALL_KEY = 'wellbee:installed-on';

/** First day WellBee was opened/installed on this device (stored once on first run). */
export function getInstalledOn(today: DateKey): DateKey {
  try {
    const saved = localStorage.getItem(INSTALL_KEY);
    if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved)) return saved;
    localStorage.setItem(INSTALL_KEY, today);
  } catch { /* ignore */ }
  return today;
}

export function periodRange(p: ReportPeriod, today: DateKey, earliest?: DateKey, installedOn?: DateKey): { from: DateKey; to: DateKey } {
  const clamp = (from: DateKey): DateKey => (installedOn && from < installedOn ? installedOn : from);
  switch (p.kind) {
    case 'm1': return { from: clamp(addMonthsKey(today, -1)), to: today };
    case 'm3': return { from: clamp(addMonthsKey(today, -3)), to: today };
    case 'm12': return { from: clamp(addMonthsKey(today, -12)), to: today };
    case 'all': return { from: clamp(earliest ?? installedOn ?? addMonthsKey(today, -12)), to: today };
    case 'custom': return p.from <= p.to ? { from: p.from, to: p.to > today ? today : p.to } : { from: p.to, to: p.from };
  }
}

/** One switch per area. `def` = on by default. `sensitive` areas (journal, cannabis and alcohol, DNA) are off until she turns them on. */
export const AREAS = [
  { id: 'questions', def: true }, { id: 'profile', def: true }, { id: 'meds', def: true }, { id: 'supplements', def: true }, { id: 'nutrition', def: true }, { id: 'lifestyle', def: true }, { id: 'sleep', def: true },
  { id: 'labs', def: true }, { id: 'readings', def: true }, { id: 'cycle', def: true }, { id: 'symptoms', def: true }, { id: 'history', def: true }, { id: 'checkups', def: true }, { id: 'teeth', def: true },
  { id: 'care', def: true }, { id: 'mood', def: true }, { id: 'screens', def: true }, { id: 'body', def: true }, { id: 'visits', def: true }, { id: 'peptides', def: true },
  { id: 'practice', def: false, sensitive: true }, { id: 'mindCycle', def: false, sensitive: true }, { id: 'mindHard', def: false, sensitive: true }, { id: 'mindGood', def: false, sensitive: true }, { id: 'journal', def: false, sensitive: true }, { id: 'private', def: false, sensitive: true }, { id: 'dna', def: false, sensitive: true },
] as const;
export type AreaId = (typeof AREAS)[number]['id'];
export type Include = Record<AreaId, boolean>;
export const defaultInclude = (): Include => Object.fromEntries(AREAS.map((a) => [a.id, a.def])) as Include;

const KEY = 'wellbee.report.include';
/** Her choices are remembered on this device (a per-device preference, not health data). New areas get their default. */
export function loadInclude(): Include {
  const base = defaultInclude();
  try { const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Include>; for (const a of AREAS) if (typeof raw[a.id] === 'boolean') base[a.id] = raw[a.id]!; } catch { /* no storage: defaults */ }
  return base;
}
export function saveInclude(i: Include): void { try { localStorage.setItem(KEY, JSON.stringify(i)); } catch { /* ignore */ } }
const PKEY = 'wellbee.report.period';
export function loadPeriod(): ReportPeriod { try { const p = JSON.parse(localStorage.getItem(PKEY) ?? 'null') as ReportPeriod | null; if (p && (PERIOD_KINDS as readonly string[]).includes(p.kind)) return p; } catch { /* default */ } return { kind: 'm3' }; }
export function savePeriod(p: ReportPeriod): void { try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch { /* ignore */ } }

const DKEY = 'wellbee.report.detail';
export type Detail = 'full' | 'short';
/** Full or Short version of the report (same areas, in brief form); remembered on this device. */
export function loadDetail(): Detail { try { return localStorage.getItem(DKEY) === 'short' ? 'short' : 'full'; } catch { return 'full'; } }
export function saveDetail(d: Detail): void { try { localStorage.setItem(DKEY, d); } catch { /* ignore */ } }
