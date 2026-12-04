import type { Entity } from '../../lib/db/entities.ts';
import { Repo } from '../../lib/db/repo.ts';
import { useSettings } from '../../store/settings';

/**
 * Settings that belong to the person (not the device) are mirrored into small per-key records in the synced `settings` store:
 * pregnancy mode, water goal, sleep goal, calorie goal, macro preset, eating window, hidden sections (Customize). One record per key, so changing one setting on the phone never overwrites a
 * different setting changed on the laptop. Theme, text size and reminders stay per device (zustand + kv).
 */
interface PrefEntry extends Entity { value: unknown }
const KEYS = { pregnancy: 'pref:pregnancy', waterGoalGlasses: 'pref:waterGoal', sleepGoalMin: 'pref:sleepGoal', calorieGoal: 'pref:calorieGoal', calorieView: 'pref:calorieView', macroPref: 'pref:macroPref', eatingWindow: 'pref:eatingWindow', hiddenSections: 'pref:sections' } as const;
type PrefKey = keyof typeof KEYS;
const NAMES = Object.keys(KEYS) as PrefKey[];
const DEFAULTS: Record<PrefKey, unknown> = { pregnancy: 'off', waterGoalGlasses: null, sleepGoalMin: null, calorieGoal: null, calorieView: 'eaten', macroPref: null, eatingWindow: { on: false }, hiddenSections: [] };
const repo = new Repo<PrefEntry>('settings');
let applying = false;
let unsubscribe: (() => void) | null = null;

/** Records win over the local copy (they are what sync delivers). */
export async function applyPrefs(): Promise<void> {
  const patch: Record<string, unknown> = {};
  for (const k of NAMES) { const r = await repo.get(KEYS[k]); if (r && !r.deletedAt) patch[k] = r.value; }
  if (!Object.keys(patch).length) return;
  applying = true;
  try { useSettings.setState(patch as never); } finally { applying = false; }
}

/** The value a person-level setting has from its record (or its default when there is none). */
export async function storedPref<K extends PrefKey>(k: K): Promise<unknown> {
  const r = await repo.get(KEYS[k]);
  return r && !r.deletedAt ? r.value : DEFAULTS[k];
}

/**
 * Restart: every setting back to its default (plus `device`, this device's own look) without writing records, then the pref records
 * still here win: the Restart deleted the older ones, and any set after it (on any device) must not be overwritten by a default.
 */
export async function resetPrefs(device: Record<string, unknown> = {}): Promise<void> {
  applying = true;
  try { useSettings.setState({ ...DEFAULTS, ...device } as never); } finally { applying = false; }
  await applyPrefs();
}

/**
 * Existing values from before sync (kept in kv) become records once, but only if the person changed them from the default. They are
 * seeded (Repo.putSeed): a value the group already has, or set later on any device, always wins over this old local copy.
 */
export async function migratePrefs(): Promise<void> {
  const st = useSettings.getState() as unknown as Record<PrefKey, unknown>;
  for (const k of NAMES) {
    if (JSON.stringify(st[k]) === JSON.stringify(DEFAULTS[k])) continue;
    await repo.putSeed({ id: KEYS[k], value: st[k] } as never);
  }
}

/** Every later change in the settings store is written as a record (and so synced). */
export function watchPrefs(): void {
  unsubscribe?.();
  unsubscribe = useSettings.subscribe((state, prev) => {
    if (applying) return;
    const s = state as unknown as Record<PrefKey, unknown>, p = prev as unknown as Record<PrefKey, unknown>;
    for (const k of NAMES) if (JSON.stringify(s[k]) !== JSON.stringify(p[k])) void (async () => {
      const cur = await repo.get(KEYS[k]);
      await repo.put({ ...(cur ?? {}), id: KEYS[k], value: s[k] } as never);
    })().catch(() => { /* locked: the kv copy still has it */ });
  });
}

export async function startPrefSync(): Promise<void> { await migratePrefs(); await applyPrefs(); watchPrefs(); }
export function stopPrefSync(): void { unsubscribe?.(); unsubscribe = null; }
