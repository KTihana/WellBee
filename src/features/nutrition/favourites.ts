import { useEffect, useState } from 'react';
import type { Entity } from '../../lib/db/entities.ts';
import { Repo } from '../../lib/db/repo.ts';
import { repos } from '../../lib/db/repos.ts';

/**
 * Favourite food ids: one small encrypted record per food (`fav:<foodId>` in the synced `settings` store), so favourites set on
 * different devices merge instead of one list overwriting the other. A removed favourite stays as `on: false` so the removal merges too.
 * Failures are silent: favourites are a convenience.
 */
interface FavEntry extends Entity { foodId: string; on: boolean; at: string }
const favs = new Repo<FavEntry>('settings');
const CHANGED = 'wellbee-favourites';
const LEGACY = 'food-favourites'; // older builds kept one JSON list in the unsynced kv store

async function migrateLegacy(): Promise<void> {
  const r = await repos.kv.get(LEGACY);
  if (!r) return;
  const ids = JSON.parse(r.value) as string[];
  const at = new Date().toISOString();
  // seeded: a favourite removed on another device (on: false there) is never switched back on by this old list
  for (const [i, foodId] of ids.entries()) await favs.putSeed({ id: `fav:${foodId}`, foodId, on: true, at: new Date(Date.parse(at) - i).toISOString() } as never);
  await repos.kv.remove(LEGACY);
}

export async function loadFavourites(): Promise<string[]> {
  try {
    await migrateLegacy();
    return (await favs.all()).filter((e) => e.id.startsWith('fav:') && e.on).sort((a, b) => b.at.localeCompare(a.at)).map((e) => e.foodId);
  } catch { return []; }
}
export async function toggleFavourite(foodId: string): Promise<boolean> {
  try {
    const cur = await favs.get(`fav:${foodId}`);
    const on = !(cur?.on ?? false);
    await favs.put({ ...(cur ?? {}), id: `fav:${foodId}`, foodId, on, at: new Date().toISOString() } as never);
    window.dispatchEvent(new Event(CHANGED)); // other open lists (e.g. Recipes page and its sheet) reload
    return on;
  } catch { return false; /* locked */ }
}
export function useFavourites() {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const load = () => void loadFavourites().then(setIds);
    load();
    window.addEventListener(CHANGED, load);
    return () => window.removeEventListener(CHANGED, load);
  }, []);
  return {
    ids,
    toggle: async (id: string) => { const on = await toggleFavourite(id); setIds(await loadFavourites()); return on; },
  };
}
