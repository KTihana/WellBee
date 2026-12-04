import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { buildModel, periodStatus, type CycleModel, type PeriodSpan, type PeriodStatus } from '../../lib/cycle.ts';
import type { CycleDay, DateKey, Period } from '../../lib/db/entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { logService, onLogChange } from '../../lib/log';
import { useSettings } from '../../store/settings';
import { useLock } from '../lock/lockStore.ts';
import { useProfile } from '../setup/profileStore.ts';
import { useNow } from '../today/useNow.ts';
import { dayKey } from '../water/water.ts';

interface Data { periods: Period[]; days: CycleDay[]; loaded: boolean }
const useData = create<Data>()(() => ({ periods: [], days: [], loaded: false }));

let seq = 0;
/** Read the periods and days once ahead of time (WarmRunner), so the cycle tip and phase draw in a screen's first frame. */
export const warmCycle = (): Promise<void> => load();
async function load() {
  const mine = ++seq;
  try {
    const [periods, days] = await Promise.all([logService('periods').list(), logService('cycleDays').list()]);
    if (mine === seq) useData.setState({ periods, days, loaded: true });
  } catch { if (mine === seq) useData.setState({ periods: [], days: [], loaded: true }); }
}
// every create / update / remove / undo of a period or a day refreshes all readers
onLogChange((store) => { if (store === 'periods' || store === 'cycleDays') void load(); });

let migrating = false;
/**
 * The setup answer "last period start" becomes a real Period record once (then it is cleared from the profile), so it can be edited or removed like any other.
 * Sync-safe: the period has a stable id and is seeded (every device makes the same record, a period she removed is never brought back, any edit beats it),
 * and clearing the answer is a local-only migration write that keeps the profile's sync stamp, so it can never overwrite a profile edit made elsewhere.
 */
async function migrateSeed(seed: DateKey, periods: Period[]) {
  if (migrating) return;
  migrating = true;
  try {
    if (!periods.some((p) => p.start === seed)) await logService('periods').seed({ id: `seed-period-${seed}`, start: seed });
    const cur = await repos.profile.getMain();
    if (cur?.lastPeriodStart === seed) {
      await repos.profile.put({ ...cur, lastPeriodStart: undefined }, { keepTimestamps: true, silent: true });
      await useProfile.getState().load();
    }
  } catch { /* try again on the next load */ } finally { migrating = false; }
}

export interface Cycle {
  loaded: boolean;
  today: DateKey;
  model: CycleModel;
  periods: Period[];
  days: CycleDay[];
  status: PeriodStatus;
  /** pregnancy mode "pregnant": cycle tracking is paused (no phase, no prompts) */
  paused: boolean;
}

/**
 * The one cycle hook: logged periods and days (encrypted, shared log layer) turned into the engine model.
 * The setup answers (last period start, typical length) seed the first predictions until real periods are logged.
 */
export function useCycle(): Cycle {
  const lock = useLock((s) => s.status);
  const open = lock === 'unlocked' || lock === 'insecure';
  useEffect(() => { if (open) void load(); else useData.setState({ periods: [], days: [], loaded: false }); }, [open]);
  const { periods, days, loaded } = useData();
  const profile = useProfile((s) => s.profile);
  const paused = useSettings((s) => s.pregnancy) === 'pregnant';
  const now = useNow();
  const today = dayKey(now);
  const seed = profile && !profile.cycleUnknown ? profile.lastPeriodStart : undefined;
  const defaultLen = profile && !profile.cycleUnknown ? profile.cycleLengthDays : undefined;
  useEffect(() => { if (open && loaded && seed && seed <= today) void migrateSeed(seed, periods); }, [open, loaded, seed, today, periods]);
  const model = useMemo(() => {
    const spans: PeriodSpan[] = periods.map((p) => ({ start: p.start, end: p.end }));
    if (seed && seed <= today && !spans.some((s) => s.start === seed)) spans.push({ start: seed });
    return buildModel(spans, today, { defaultCycleLength: defaultLen && defaultLen > 0 ? defaultLen : undefined });
  }, [periods, seed, defaultLen, today]);
  return { loaded, today, model, periods, days, status: periodStatus(model), paused };
}
