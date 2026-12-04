import type { Entity, Profile } from '../../lib/db/entities.ts';
import { getDb } from '../../lib/db/database.ts';
import { Repo } from '../../lib/db/repo.ts';
import { repos } from '../../lib/db/repos.ts';
import { STORE_NAMES, type EncRow, type StoreName } from '../../lib/db/schema.ts';
import { announceChanged, onPulled, requestSync } from '../../lib/sync/engine.ts';
import { parseHlc } from '../../lib/sync/hlc.ts';
import { correctedNow, getRec } from '../../lib/sync/tracker.ts';
import { resetPrefs, storedPref } from '../sync/prefs.ts';
import { useProfile } from '../setup/profileStore.ts';
import { useSettings } from '../../store/settings';

/**
 * Restart (Me > Settings): a fresh start on every paired device. Logs, ticks and history are deleted and settings go back to their
 * defaults; owned things (profile basics, DNA, her routines and calendar plans, shopping list, recipes, shelves, stack, pantry, labs,
 * photos) stay. See docs/sync.md "Restart".
 *
 * Sync: the device that restarts writes a marker record (`settings/restart:at`, value = the restart time) and deletes with fresh
 * stamps, so its tombstones beat every older edit. Every other device, when the marker arrives, does the same to its own records
 * that are older than the restart time (including ones it never pushed), so nothing old can sync back. Anything made after the
 * restart time is kept.
 */

/** Log / tracking stores: every record goes. (`skinLog` only where the skincare store exists.) */
export const LOG_STORES = (['foodLog', 'waterLog', 'workouts', 'activityLog', 'bodyLog', 'sleepLog', 'moodLog', 'calmLog', 'calendarCompletions',
  'dreams', 'periods', 'cycleDays', 'skinLog', 'hairLog', 'experiments', 'homeReadings', 'ventLog', 'screenings', 'reflections', 'practiceLog', 'habitLog', 'healthLog', 'visitPrep', 'teethLog', 'peptideLog', 'peptideSetup', 'mindLog'] as string[]).filter((s): s is StoreName => (STORE_NAMES as string[]).includes(s));
/** Synced settings records that are reset: every `pref:*` (goals, eating window, pregnancy, sections, card order, ...). Favourites (`fav:*`) stay. */
const isPref = (id: string) => id.startsWith('pref:');
/** Log stores that also hold things she owns: those records stay (skincare: her edited routines `routine:am` / `routine:pm`; hair care: `routine:*` and her wash settings; check-ins, skips, swaps and treatments go). */
export const KEEP_IN_LOG: Partial<Record<StoreName, (id: string) => boolean>> = { skinLog: (id) => id.startsWith('routine:'), hairLog: (id) => id.startsWith('routine:') || id === 'settings' };
export const MARKER = 'restart:at';
const APPLIED = 'restartApplied'; // plain meta, per device: the newest restart time this device has carried out

interface Marker extends Entity { value: { at: number; mode?: 'fresh' } }
const settings = new Repo<Marker>('settings');

/** Last change of a record on this device: its sync stamp, or (sync off) its updatedAt. */
async function changedBefore(store: StoreName, id: string, at: number): Promise<boolean> {
  const rec = await getRec(store, id);
  const wall = rec ? parseHlc(rec.h)?.wall : undefined;
  if (wall !== undefined) return wall < at;
  const row = (await (await getDb()).get(store, id)) as EncRow | undefined;
  return !row || Date.parse(row.updatedAt) < at;
}

async function clearOlder(store: StoreName, at: number, keep: (id: string) => boolean = () => false): Promise<void> {
  const repo = new Repo<Entity>(store);
  for (const id of (await (await getDb()).getAllKeys(store)) as string[]) {
    if (!keep(id) && (await changedBefore(store, id, at))) await repo.remove(id, { stampAt: at });
  }
}

/** Carry out a restart of time `at` on this device (the one that pressed Restart, or one following it: the same work). */
export async function applyRestart(at: number, mode?: 'fresh'): Promise<void> {
  if (mode === 'fresh') return applyFresh(at);
  for (const s of LOG_STORES) await clearOlder(s, at, KEEP_IN_LOG[s]);
  await clearOlder('settings', at, (id) => !isPref(id));
  // Pantry items stay; their edit history (amounts used) goes, on each device by itself (silently, no new version: an edit made
  // elsewhere before the restart and not yet received must not lose to this rewrite).
  for (const item of await repos.inventory.all()) if (item.history?.length && (await changedBefore('inventory', item.id, at))) await repos.inventory.put({ ...item, history: undefined }, { silent: true, keepTimestamps: true });
  // Pregnancy mode in the profile follows the setting (off, unless set again after the restart), only if the profile is older than the
  // restart, and stamped at the restart time (a later change anywhere wins).
  const pregnancy = (await storedPref('pregnancy')) as Profile['pregnancyMode'];
  const profile = await repos.profile.getMain();
  let nextProfile: Profile | undefined;
  if (profile && profile.pregnancyMode !== pregnancy && (await changedBefore('profile', 'main', at))) {
    nextProfile = await repos.profile.put({ ...profile, pregnancyMode: pregnancy, updatedAt: new Date(at).toISOString() }, { keepTimestamps: true, stampAt: at });
  }
  // The data part is done: marked now, so a failing look reset below (storage full) can never make it run again on every pull.
  await (await getDb()).put('meta', at, APPLIED);
  // Settings back to defaults without writing records (the older pref records were deleted above; newer ones win), this device's look,
  // and the screens' in-memory copies. Saving them to browser storage can fail; the app state is already right, so that is only logged.
  try { await resetPrefs({ theme: 'light', textSize: 'default', onlineBarcode: false }); } catch (e) { console.warn('restart: settings reset not saved', e); }
  try { const { useFitPrefs } = await import('../fitness/prefs.ts'); useFitPrefs.setState({ weightGoalKg: undefined }); } catch (e) { console.warn('restart: fitness settings not saved', e); }
  if (nextProfile && useProfile.getState().loaded) useProfile.setState({ profile: nextProfile });
  announceChanged([...LOG_STORES, 'settings', 'inventory', 'profile']);
}

/** The Restart button: mark the restart for every device, carry it out here, and sync it out right away. */
/**
 * "Start fresh, keep DNA": every record in every store goes except DNA (genotypes, cached profile, the packed blob), the marker and
 * the section / card-order settings. Same stamping as a restart, so paired devices follow and nothing old can sync back.
 */
export const FRESH_KEEP_STORES: readonly StoreName[] = ['dnaGenotypes', 'dnaProfile', 'kv'];
export const freshKeepsSetting = (id: string) => id === MARKER || id === 'pref:sections' || id.startsWith('pref:order:');
/** localStorage keys that are settings (language, theme, lock look, DNA choices, sample mode); every other `wellbee*` key is a personal leftover. */
const KEEP_LS = ['wellbee-settings', 'wellbee-lock-prefs', 'wellbee.dna.packageDeclined', 'wellbee-dna-demo', 'wellbee-dna-package', 'wellbee.pdf.lang', 'wellbee-sample', 'wellbee.sample'];
/** kv rows (encrypted device store) that stay: settings (theme, language, text size) and backup state (code, last backup). */
const KEEP_KV = (id: string) => id === 'wellbee-settings' || id === 'wellbee-backup-state';

async function applyFresh(at: number): Promise<void> {
  const db = await getDb();
  const dnaBlobs = new Set<string>();
  const g = (await repos.dnaGenotypes.getMain().catch(() => undefined)) as { blobId?: string } | undefined;
  if (g?.blobId) dnaBlobs.add(g.blobId);
  const clear = async (store: StoreName, keep: (id: string) => boolean = () => false) => {
    const repo = new Repo<Entity>(store);
    for (const id of (await db.getAllKeys(store)) as string[]) {
      if (!keep(id) && (await changedBefore(store, id, at))) await repo.remove(id, { stampAt: at, noHistory: true });
    }
  };
  const starter = (id: string) => id.startsWith('starter-'); // app-made starter routines are not personal data
  for (const s of STORE_NAMES) {
    if (FRESH_KEEP_STORES.includes(s)) continue;
    if (s === 'settings') await clear(s, freshKeepsSetting);
    else if (s === 'blobs') await clear(s, (id) => dnaBlobs.has(id));
    else if (s === 'routines' || s === 'calendarItems') await clear(s, starter);
    else await clear(s);
  }
  // kv (not synced): drop everything but settings and backup state.
  for (const id of (await db.getAllKeys('kv')) as string[]) if (!KEEP_KV(id)) await db.delete('kv', id);
  await db.put('meta', at, APPLIED);
  // Plain browser storage: personal leftovers (drafts, dismissed tips, timers) go; settings stay.
  try {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '');
    for (const k of keys) if (/^wellbee/i.test(k) && !KEEP_LS.some((p) => k === p || k.startsWith(p))) localStorage.removeItem(k);
    sessionStorage.clear();
  } catch { /* storage unavailable */ }
  try { await resetPrefs({ onlineBarcode: false, hiddenSections: useSettings.getState().hiddenSections }); } catch (e) { console.warn('fresh: settings reset not saved', e); }
  try { const { useFitPrefs } = await import('../fitness/prefs.ts'); useFitPrefs.setState({ weightGoalKg: undefined }); } catch (e) { console.warn('fresh: fitness settings not saved', e); }
  useProfile.setState({ profile: null, loaded: true }); // no profile: setup asks the basics again
  announceChanged([...STORE_NAMES]);
}

export async function restartEverywhere(now = correctedNow(), mode?: 'fresh'): Promise<void> {
  await settings.put({ id: MARKER, value: mode ? { at: now, mode } : { at: now } } as never);
  await applyRestart(now, mode);
  if (!mode) await reassertKept(now);
  requestSync(0);
}

/**
 * Records kept inside log stores (KEEP_IN_LOG) are sent again, stamped just after the restart: a paired device on an older app
 * version (without KEEP_IN_LOG) deletes them when it follows, stamped at the restart time, and this newer copy wins over that.
 * Only the restarting device does it, and only for records not changed since (a later edit keeps its own, newer stamp).
 */
async function reassertKept(at: number): Promise<void> {
  for (const [store, keep] of Object.entries(KEEP_IN_LOG) as [StoreName, (id: string) => boolean][]) {
    const repo = new Repo<Entity>(store);
    for (const id of (await (await getDb()).getAllKeys(store)) as string[]) {
      if (!keep(id) || !(await changedBefore(store, id, at + 1))) continue;
      const rec = await repo.get(id).catch(() => undefined);
      if (rec) await repo.put(rec, { keepTimestamps: true, stampAt: at + 1 });
    }
  }
}

/** On unlock and after every pull that touched settings: a restart made on another device that this one has not carried out yet. */
export async function followRestart(): Promise<boolean> {
  const m = await settings.get(MARKER).catch(() => undefined);
  const at = m?.value?.at;
  if (typeof at !== 'number') return false;
  const done = ((await (await getDb()).get('meta', APPLIED)) as number | undefined) ?? 0;
  if (at <= done) return false;
  await applyRestart(at, m?.value?.mode);
  return true;
}

let following: Promise<boolean> | null = null;
/** followRestart, one run at a time (unlock, every pull, the sync engine's receive-before-send). */
export function follow(): Promise<boolean> {
  following ??= followRestart().catch((e) => { console.warn('restart follow failed', e); return false; }).finally(() => { following = null; });
  return following;
}
// Sync carries out a Restart that arrives in a pull before it sends anything (see lib/sync/engine.ts onPulled).
onPulled(follow);
