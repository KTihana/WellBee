import { useMemo } from 'react';
import { useLog } from '../../lib/log';
import { weightPoints } from '../../lib/fitness.ts';
import { resolveWeightKg } from './targets.ts';

/** Latest known body weight: newest Fitness > Progress weigh-in, else the profile weight. Undefined when neither exists. */
export function useKnownWeightKg(profileKg?: number): number | undefined {
  const body = useLog('bodyLog');
  return useMemo(() => resolveWeightKg(weightPoints(body.items), profileKg), [body.items, profileKg]);
}
