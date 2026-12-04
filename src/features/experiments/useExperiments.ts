import { useMemo } from 'react';
import type { DateKey } from '../../lib/db/entities.ts';
import type { ExperimentRec } from '../../lib/db/goal-entities.ts';
import { evaluate, isFinished, type ExperimentData, type ExperimentResult } from '../../lib/experiments.ts';
import { useLog } from '../../lib/log';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow.ts';

export interface ExperimentView { exp: ExperimentRec; ticks: DateKey[]; finished: boolean; result?: ExperimentResult }

/** Running experiments (newest first) and finished ones with their before / during result, live from the logs. */
export function useExperiments(): { running: ExperimentView[]; finished: ExperimentView[]; today: DateKey; loading: boolean } {
  const today = dayKeyOf(useNow());
  const { items, loading } = useLog('experiments');
  const sleep = useLog('sleepLog').items, mood = useLog('moodLog').items, skin = useLog('skinLog').items, cycle = useLog('cycleDays').items;
  return useMemo(() => {
    const data: ExperimentData = { sleep, mood, skin, cycle };
    const ticks = new Map<string, DateKey[]>();
    for (const r of items) if (r.kind === 'tick' && r.expId && r.date) ticks.set(r.expId, [...(ticks.get(r.expId) ?? []), r.date]);
    const views = items.filter((r) => r.kind === 'experiment' && r.startDate).sort((a, b) => b.startDate!.localeCompare(a.startDate!)).map((exp): ExperimentView => {
      const t = ticks.get(exp.id) ?? [];
      const finished = isFinished(exp, today);
      return { exp, ticks: t, finished, result: finished ? evaluate(exp, data, t, today) : undefined };
    });
    return { running: views.filter((v) => !v.finished), finished: views.filter((v) => v.finished), today, loading };
  }, [items, sleep, mood, skin, cycle, today, loading]);
}
