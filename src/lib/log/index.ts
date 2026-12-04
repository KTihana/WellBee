import i18n from '../../i18n';
import type { Entity } from '../db/entities.ts';
import { repos, type Repos } from '../db/repos.ts';
import type { Repo } from '../db/repo.ts';
import './strings.ts';
import { LogService, type LogResult } from './service.ts';
import { useToast } from './toast.ts';

export { LogService, UNDO_MS, onLogChange, emitLogChange, type Clock, type UndoHandle, type LogResult } from './service.ts';
export { useToast, TOAST_MS } from './toast.ts';
export { useLog, warmLogs, cachedStore } from './useLog.ts';

/** Stores that hold plain Repo records (not singletons). */
export type LogStore = { [K in keyof Repos]: Repos[K] extends Repo<infer T> ? (Repos[K] extends { getMain: unknown } ? never : T extends Entity ? K : never) : never }[keyof Repos];
export type LogOf<K extends LogStore> = Repos[K] extends Repo<infer T> ? T : never;

const services = new Map<string, LogService<Entity>>();
export function logService<K extends LogStore>(store: K): LogService<LogOf<K>> {
  let s = services.get(store);
  if (!s) { s = new LogService(repos[store] as unknown as Repo<Entity>); services.set(store, s); }
  return s as unknown as LogService<LogOf<K>>;
}

function announce(message: string, r: LogResult<Entity>) { useToast.getState().show(message, r.undo); }
const fail = () => useToast.getState().show(i18n.t('log.error'));

/** Create + friendly "Saved · Undo" toast. Never throws (a failure becomes a toast). */
export async function logCreate<K extends LogStore>(store: K, input: Parameters<LogService<LogOf<K>>['create']>[0], message?: string): Promise<LogOf<K> | undefined> {
  try { const r = await logService(store).create(input); announce(message ?? i18n.t('log.saved'), r as unknown as LogResult<Entity>); return r.record; } catch { fail(); }
}
/** Returns true when saved (or nothing changed), false when it failed (error toast shown). */
export async function logUpdate<K extends LogStore>(store: K, id: string, patch: Partial<LogOf<K>>, message?: string): Promise<boolean> {
  try { const r = await logService(store).update(id, patch); if (r.undo.expiresAt) announce(message ?? i18n.t('log.updated'), r as unknown as LogResult<Entity>); return true; } catch { fail(); return false; }
}
export async function logRemove<K extends LogStore>(store: K, id: string, message?: string): Promise<void> {
  try { const r = await logService(store).remove(id); announce(message ?? i18n.t('log.removed'), r as unknown as LogResult<Entity>); } catch { fail(); }
}
