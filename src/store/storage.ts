import type { StateStorage } from 'zustand/middleware';
import { repos } from '../lib/db/repos.ts';
import { session } from '../lib/db/session.ts';

/**
 * Storage adapter for zustand persist. Two tiers:
 *  - Encrypted tier (the `kv` store in the encrypted IndexedDB): the full persisted JSON. Only available while unlocked.
 *  - Plain mirror (localStorage, same key as before): ONLY the language, theme and text-size choice, so the lock screen can be localised
 *    before unlock. Nothing else from a persisted store is ever written here.
 * Locked: getItem returns the plain mirror synchronously. After unlock the lock feature calls
 * `store.persist.rehydrate()`, which re-reads through the encrypted tier.
 * Anything else (new fields, pregnancy mode, ...) belongs in the typed repositories (src/lib/db), not here.
 */

const PLAIN_FIELDS = ['lang', 'theme', 'textSize'] as const;

function mirror(value: string): string {
  try {
    const parsed = JSON.parse(value) as { state?: Record<string, unknown>; version?: number };
    const state: Record<string, unknown> = {};
    for (const f of PLAIN_FIELDS) if (parsed.state && f in parsed.state) state[f] = parsed.state[f];
    return JSON.stringify({ state, version: parsed.version ?? 0 });
  } catch { return value; }
}

const plainGet = (name: string) => { try { return localStorage.getItem(name); } catch { return null; } };

export const appStorage: StateStorage = {
  getItem: (name) => {
    if (!session.isUnlocked()) return plainGet(name);
    return repos.kv.get(name).then((e) => e?.value ?? plainGet(name)).catch(() => plainGet(name));
  },
  setItem: async (name, value) => {
    try { localStorage.setItem(name, mirror(value)); } catch { /* storage unavailable */ }
    if (session.isUnlocked()) await repos.kv.put({ id: name, value });
  },
  removeItem: async (name) => {
    try { localStorage.removeItem(name); } catch { /* ignore */ }
    if (session.isUnlocked()) await repos.kv.remove(name);
  },
};
