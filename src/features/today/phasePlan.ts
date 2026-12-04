import { useCallback, useMemo, useState } from 'react';
import { phaseAdjustments, type Adjustment } from '../../lib/phase-plan.ts';
import { useLog } from '../../lib/log';
import { isWindDown } from '../sleep/windDown.ts';
import { useCycle } from '../cycle/store.ts';
import { useRoutines } from '../calendar';
import { dayKey } from '../water/water.ts';
import type { PlanItem } from './planSource.ts';

const KEY = 'wellbee-plan-kept';
/** The adjustment keys the person kept as original today ('Keep original'); also read by the live-mode coach. */
export const keptToday = (): string[] => read(dayKey());
const read = (day: string): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v.day === day && Array.isArray(v.keys) ? v.keys : []; } catch { return []; } };
const write = (day: string, keys: string[]) => { try { localStorage.setItem(KEY, JSON.stringify({ day, keys })); } catch { /* private mode: the choice lasts until reload */ } };

/** Today's phase adjustments (quiet suggestions, see lib/phase-plan.ts). "Keep original" remembers the choice for the day only. Empty without cycle data or while pregnant. */
export function usePhasePlan(items: PlanItem[]): { adjustments: Map<string, Adjustment>; extras: Adjustment[]; keep: (key: string) => void } {
  const { loaded, model, paused, days, today } = useCycle();
  const sleep = useLog('sleepLog').items;
  const { routines } = useRoutines();
  const [kept, setKept] = useState<string[]>(() => read(dayKey()));
  const keep = useCallback((key: string) => setKept((cur) => { const next = [...cur, key]; write(dayKey(), next); return next; }), []);
  return useMemo(() => {
    const windIds = new Set(routines.filter(isWindDown).map((r) => r.id));
    const night = sleep.find((s) => s.date === today && s.kind !== 'nap' && s.durationMin !== undefined);
    const all = loaded ? phaseAdjustments({
      model, today, paused,
      items: items.map((i) => ({ id: i.id, type: i.type, time: i.time, done: i.done, windDown: !!i.routineId && windIds.has(i.routineId) })),
      flowToday: days.find((d) => d.date === today)?.flow,
      sleepMin: night?.durationMin,
    }) : [];
    const shown = all.filter((a) => !kept.includes(a.key));
    return { adjustments: new Map(shown.filter((a) => a.itemId).map((a) => [a.itemId!, a])), extras: shown.filter((a) => !a.itemId), keep };
  }, [loaded, model, today, paused, days, sleep, routines, items, kept, keep]);
}
