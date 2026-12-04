import { useMemo } from 'react';
import { useLog } from '../../lib/log';
import { bestExercise, type Suggestion } from './helped.ts';

/** The exercise to offer: the one that helped most (from her "Feel better?" taps), else calm 5/5. */
export function useSuggestion(): Suggestion {
  const { items } = useLog('calmLog');
  return useMemo(() => bestExercise(items), [items]);
}
