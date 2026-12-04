import i18n from '../../i18n';
import type { UserGoal } from '../../lib/db/goal-entities.ts';
import { logCreate, logRemove, logUpdate } from '../../lib/log';
import './strings.ts';

export type GoalInput = Omit<UserGoal, 'id' | 'createdAt' | 'updatedAt'>;
export const addGoal = (g: GoalInput) => logCreate('goals', g, i18n.t('goals.saved') as string);
export const saveGoal = (id: string, patch: Partial<GoalInput>) => logUpdate('goals', id, patch, i18n.t('goals.saved') as string);
export const removeGoal = (id: string) => logRemove('goals', id, i18n.t('goals.removed') as string);
