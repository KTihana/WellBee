import { open, seal } from '../crypto/aead.ts';
import { fromUtf8, utf8 } from '../crypto/bytes.ts';
import { getDb } from './database.ts';
import type { DateKey, Entity } from './entities.ts';
import { newId } from './ids.ts';
import { ENCRYPTED_STORES, SCHEMA_VERSION, type EncRow, type StoreName } from './schema.ts';
import { LockedError, session } from './session.ts';
import { SEED_ISO } from '../sync/hlc.ts';
import { getRec, markChanged, wasDeleted } from '../sync/tracker.ts';

/** Rows this device has that cannot be opened (`store/id`, plain meta, no content), newest report last. */
export async function unreadableRows(): Promise<string[]> {
  return ((await (await getDb()).get('meta', 'unreadableRows')) as string[] | undefined) ?? [];
}
async function reportUnreadable(store: string, id: string): Promise<void> {
  const key = `${store}/${id}`, list = await unreadableRows();
  if (list.includes(key)) return;
  console.warn(`db: a ${store} row could not be opened and is left out (${list.length + 1} unreadable)`);
  await (await getDb()).put('meta', [...list, key].slice(-200), 'unreadableRows');
}

/** AAD binds a ciphertext to its store, id and schema version: rows cannot be swapped or replayed across records. */
export const rowAad = (store: string, id: string, v: number) => `wellbee:row:${store}:${id}:${v}`;

/**
 * DEV ONLY. Plain http on the LAN (e.g. http://192.168.0.69:3000) is not a secure context: no WebCrypto, so no data key
 * and every save used to fail ("Could not save"). In dev builds that case stores rows unencrypted (empty `iv`) so features
 * can be tested without https. Production builds never do this: the lock gate requires a secure context there.
 */
export const plaintextDev = (): boolean => import.meta.env.DEV && !session.isUnlocked() && (typeof crypto === 'undefined' || !crypto.subtle);

/** Set by changes.ts: called after a save / hard delete of a tracked store with the stored (before) and new (after) record. */
type ChangeHook = (store: string, prev: Entity | undefined, next: Entity | undefined) => Promise<void>;
let changeHook: ChangeHook | null = null;
export function setChangeHook(fn: ChangeHook | null): void { changeHook = fn; }
const TRACKED_STORES = new Set(['settings', 'profile', 'bodyLog', 'checkups', 'treatments', 'supplements', 'goals', 'skinLog', 'hairLog', 'medicalHistory']);

type NewEntity<T extends Entity> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> & Partial<Pick<T, 'id' | 'createdAt' | 'updatedAt'>>;

/**
 * Typed repository over one encrypted store. Whole entity is JSON-encrypted into `ct`.
 * Only id, version, iv, updatedAt (and `date` for date-indexed stores) are plaintext.
 */
export class Repo<T extends Entity> {
  constructor(readonly store: StoreName) {}

  private async encode(entity: T): Promise<EncRow> {
    const sealed = plaintextDev()
      ? { iv: new Uint8Array(0), ct: utf8(JSON.stringify(entity)) }
      : await seal(session.key(), utf8(JSON.stringify(entity)), rowAad(this.store, entity.id, SCHEMA_VERSION));
    const row: EncRow = { id: entity.id, v: SCHEMA_VERSION, iv: sealed.iv, ct: sealed.ct, updatedAt: entity.updatedAt };
    if (ENCRYPTED_STORES[this.store].dateIndex) {
      const d = (entity as unknown as { date?: DateKey }).date;
      if (!d) throw new Error(`${this.store}: entity needs a date`);
      row.date = d;
    }
    return row;
  }

  private async decode(row: EncRow): Promise<T> {
    if (import.meta.env.DEV && row.iv.length === 0) return JSON.parse(fromUtf8(row.ct)) as T; // dev plaintext row (see plaintextDev)
    const pt = await open(session.key(), { iv: row.iv as Uint8Array<ArrayBuffer>, ct: row.ct as Uint8Array<ArrayBuffer> }, rowAad(this.store, row.id, row.v));
    return JSON.parse(fromUtf8(pt)) as T;
  }

  /** Create or update. Fills id/createdAt/updatedAt. Returns the stored entity. */
  async put(input: NewEntity<T>, opts: { keepTimestamps?: boolean; silent?: boolean; stampAt?: number } = {}): Promise<T> {
    const now = new Date().toISOString();
    const entity = { ...input, id: input.id ?? newId(), createdAt: input.createdAt ?? now, updatedAt: opts.keepTimestamps && input.updatedAt ? input.updatedAt : now } as T;
    const prev = changeHook && TRACKED_STORES.has(this.store) ? await this.get(entity.id).catch(() => undefined) : undefined;
    await (await getDb()).put(this.store, await this.encode(entity));
    if (!opts.silent) await markChanged(this.store, entity.id, false, { stampAt: opts.stampAt }); // sync bookkeeping (no-op until paired)
    if (changeHook && TRACKED_STORES.has(this.store)) await changeHook(this.store, prev, entity).catch(() => {}); // dated history (changes.ts); never blocks the save
    return entity;
  }

  /**
   * Content the app makes on its own (starter routines, a migrated setup answer or old setting). It must never beat real data:
   * nothing is written when this id exists here or the group ever had it (a delete included), and what is written carries
   * updatedAt = epoch and the lowest sync stamp, so any real edit or delete of the same id, on any device, wins. Returns null when skipped.
   */
  async putSeed(input: NewEntity<T> & { id: string }): Promise<T | null> {
    const db = await getDb();
    if ((await db.get(this.store, input.id)) || (await getRec(this.store, input.id)) || (await wasDeleted(this.store, input.id))) return null;
    const entity = { ...input, createdAt: input.createdAt ?? new Date().toISOString(), updatedAt: SEED_ISO } as T;
    await db.put(this.store, await this.encode(entity));
    await markChanged(this.store, entity.id, false, { seed: true });
    return entity;
  }

  async get(id: string): Promise<T | undefined> {
    const row = (await (await getDb()).get(this.store, id)) as EncRow | undefined;
    return row ? this.decode(row) : undefined;
  }

  /** `stampAt`: the delete counts as made at that time for sync (Restart), so newer versions elsewhere survive it. */
  async remove(id: string, opts: { silent?: boolean; stampAt?: number; noHistory?: boolean } = {}): Promise<void> {
    const prev = changeHook && !opts.noHistory && TRACKED_STORES.has(this.store) ? await this.get(id).catch(() => undefined) : undefined;
    await (await getDb()).delete(this.store, id);
    if (!opts.silent) await markChanged(this.store, id, true, { stampAt: opts.stampAt });
    if (changeHook && prev) await changeHook(this.store, prev, undefined).catch(() => {});
  }

  async all(): Promise<T[]> {
    const rows = (await (await getDb()).getAll(this.store)) as EncRow[];
    return (await this.decodeAll(rows)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  /**
   * Many rows at once: one row that cannot be opened (written under another key, e.g. by a stale tab after "Delete all data", or damaged)
   * is left out and reported (see `unreadableRows`) instead of failing the whole store. A locked session still throws.
   */
  private async decodeAll(rows: EncRow[]): Promise<T[]> {
    const out = await Promise.all(rows.map((r) => this.decode(r).catch((e: unknown) => {
      if (e instanceof LockedError || !session.isUnlocked()) throw e;
      void reportUnreadable(this.store, r.id);
      return null;
    })));
    return out.filter((x): x is Awaited<T> => x !== null) as T[];
  }

  async count(): Promise<number> { return (await getDb()).count(this.store); }

  /** Date-indexed stores only. Inclusive range on the plain `date` index. */
  async byDateRange(from: DateKey, to: DateKey): Promise<T[]> {
    if (!ENCRYPTED_STORES[this.store].dateIndex) throw new Error(`${this.store} has no plain date index; use all() and filter`);
    const rows = (await (await getDb()).getAllFromIndex(this.store, 'date', IDBKeyRange.bound(from, to))) as EncRow[];
    return this.decodeAll(rows);
  }

  byDate(date: DateKey): Promise<T[]> { return this.byDateRange(date, date); }

  async clear(): Promise<void> {
    const db = await getDb();
    const ids = (await db.getAllKeys(this.store)) as string[];
    await db.clear(this.store);
    for (const id of ids) await markChanged(this.store, id, true);
  }
}

/** Single-record stores (settings, dnaProfile, dnaGenotypes): fixed id 'main'. */
export class SingletonRepo<T extends Entity> extends Repo<T> {
  static readonly ID = 'main';
  getMain(): Promise<T | undefined> { return this.get(SingletonRepo.ID); }
  setMain(value: NewEntity<T>): Promise<T> { return this.put({ ...value, id: SingletonRepo.ID }); }
}
