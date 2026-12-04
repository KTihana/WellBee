import { useCallback, useEffect, useState } from 'react';
import type { DateKey } from '../db/entities.ts';
import { logCreate, logRemove, logService, logUpdate, type LogOf, type LogStore } from './index.ts';
import { onLogChange } from './service.ts';

/**
 * The last list read per store+date. A screen that mounts a second reader of the same data (or opens again) starts with it instead of an empty list,
 * so the empty state is never drawn and then replaced by the real text. Any change drops the entry; mounted readers reload and refill it.
 */
const cache = new Map<string, unknown[]>();
const version = new Map<string, number>(); // bumped on every change, so a read that started before it never fills the cache with old rows
onLogChange((s) => { version.set(s, (version.get(s) ?? 0) + 1); for (const k of [...cache.keys()]) if (k.startsWith(`${s}|`)) cache.delete(k); });

/** What a reader of this store+date can show right now without waiting: its own cached list, or the date's rows out of the whole-store list. */
function cached<T>(store: string, date: string | undefined): T[] | undefined {
  const own = cache.get(`${store}|${date ?? ''}`);
  if (own) return own as T[];
  const all = date ? cache.get(`${store}|`) : undefined;
  return all ? (all as { date?: string }[]).filter((r) => r.date === date) as T[] : undefined;
}

/** Read whole stores into the cache (after unlock, when idle), so a screen opened later draws its final content in its first frame. */
export async function warmLogs(stores: readonly LogStore[]): Promise<void> {
  await Promise.all(stores.map(async (s) => {
    const key = `${s}|`, v = version.get(s) ?? 0;
    if (cache.has(key)) return;
    try { const l = await logService(s).list(); if ((version.get(s) ?? 0) === v) cache.set(key, l); } catch { /* locked: the screen reads it itself */ }
  }));
}

/** The whole store as cached right now, without reading. Undefined until warmed (or after a change, until the next read). For synchronous reads such as the search "Try" chips. */
export function cachedStore<K extends LogStore>(store: K): LogOf<K>[] | undefined { return cache.get(`${store}|`) as LogOf<K>[] | undefined; }

/** `useLog('waterLog', { date })`: live list plus create/update/remove that show the Undo toast. */
export function useLog<K extends LogStore>(store: K, opts: { date?: DateKey } = {}) {
  const date = opts.date, key = `${store}|${date ?? ''}`;
  const [items, setItems] = useState<LogOf<K>[]>(() => cached<LogOf<K>>(store, date) ?? []);
  const [loading, setLoading] = useState(() => !cached(store, date));
  const reload = useCallback(async () => {
    try { const v = version.get(store) ?? 0; const l = await logService(store).list(date); if ((version.get(store) ?? 0) === v) cache.set(key, l); setItems(l); } catch { setItems([]); } finally { setLoading(false); }
  }, [store, date, key]);
  useEffect(() => {
    void reload();
    return onLogChange((s) => { if (s === store) void reload(); });
  }, [store, reload]);
  return {
    items, loading,
    create: (input: Parameters<typeof logCreate<K>>[1], message?: string) => logCreate(store, input, message),
    update: (id: string, patch: Partial<LogOf<K>>, message?: string) => logUpdate(store, id, patch, message),
    remove: (id: string, message?: string) => logRemove(store, id, message),
    history: (id: string) => logService(store).history(id),
  };
}
