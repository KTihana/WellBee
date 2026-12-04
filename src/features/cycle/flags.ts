import { useMemo } from 'react';
import { cycleFlags, type CycleFlag } from '../../lib/cycleFlags.ts';
import { useCycle } from './store.ts';

/** The cycle health flags that fire right now (none while pregnancy mode pauses tracking). The one hook for the Cycle page and, later, Check-ups. */
export function useCycleFlags(): CycleFlag[] {
  const { model, days, paused } = useCycle();
  return useMemo(() => cycleFlags(model, days, { pregnant: paused }), [model, days, paused]);
}
export { cycleFlags } from '../../lib/cycleFlags.ts';
export type { CycleFlag, CycleFlagKind } from '../../lib/cycleFlags.ts';
