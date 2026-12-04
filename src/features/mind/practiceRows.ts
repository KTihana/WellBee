import type { PracticeKind } from '../../lib/mind/practice.ts';

/** The "what" column of a Recent row: the type, only when it is not the default (a plain meditation or a plain shower shows nothing). */
export const recentWhat = (kind: PracticeKind, type?: string): boolean => !!type && !(kind === 'cold' && type === 'shower');
