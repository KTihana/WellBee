import type { Entity, EntityVersion } from '../db/entities.ts';
import type { Repo } from '../db/repo.ts';
import { ENCRYPTED_STORES } from '../db/schema.ts';

/** How long an Undo stays possible, and therefore how long a soft-deleted record survives before it is purged. */
export const UNDO_MS = 6000;

export interface Clock {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}
export const realClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export interface UndoHandle {
  /** Restores the exact previous state. Resolves false when the window has expired or nothing could be restored. */
  undo(): Promise<boolean>;
  readonly expiresAt: number;
}
export interface LogResult<T> { record: T; undo: UndoHandle }

const listeners = new Set<(store: string) => void>();
/** Subscribe to any mutation (create, update, delete, undo, purge). Used by `useLog` to refresh lists. */
export function onLogChange(fn: (store: string) => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** Tell open screens that records of `store` changed behind their back (sync applied remote edits). */
export function emitLogChange(store: string): void { for (const l of listeners) l(store); }

const stripMeta = (e: Entity): Record<string, unknown> => {
  const { history: _h, deletedAt: _d, ...rest } = e as Entity & Record<string, unknown>;
  void _h; void _d;
  return rest;
};
const sameData = (a: Entity, b: Entity) => JSON.stringify(stripMeta(a)) === JSON.stringify(stripMeta(b));

/**
 * Generic log service over one encrypted repo: create / update / soft delete / list, each returning an Undo handle,
 * plus per-record edit history. Everything lives inside the encrypted record (no schema or plaintext change).
 */
export class LogService<T extends Entity> {
  private timers = new Map<string, unknown>();
  constructor(
    readonly repo: Repo<T>,
    private readonly opts: { undoMs?: number; clock?: Clock } = {},
  ) {}

  private get undoMs() { return this.opts.undoMs ?? UNDO_MS; }
  private get clock() { return this.opts.clock ?? realClock; }
  private changed() { for (const l of listeners) l(this.repo.store); }

  private handle(expiresAt: number, restore: () => Promise<boolean>): UndoHandle {
    let used = false;
    return {
      expiresAt,
      undo: async () => {
        if (used || this.clock.now() > expiresAt) return false;
        used = true;
        const ok = await restore();
        if (ok) this.changed();
        return ok;
      },
    };
  }

  async create(input: Parameters<Repo<T>['put']>[0]): Promise<LogResult<T>> {
    const record = await this.repo.put(input);
    this.changed();
    const undo = this.handle(this.clock.now() + this.undoMs, async () => {
      const cur = await this.repo.get(record.id);
      if (!cur) return false;
      await this.repo.remove(record.id);
      return true;
    });
    return { record, undo };
  }

  /** Starter / default content (see Repo.putSeed): written only if this id was never seen here or in the group, and ranked below any real edit. */
  async seed(input: Parameters<Repo<T>['putSeed']>[0]): Promise<T | null> {
    const record = await this.repo.putSeed(input);
    if (record) this.changed();
    return record;
  }

  /** Shallow-merges `patch`, pushing the previous version onto the history (all kept). No-op when nothing changed. */
  async update(id: string, patch: Partial<T>): Promise<LogResult<T>> {
    const prev = await this.repo.get(id);
    if (!prev || prev.deletedAt) throw new Error(`${this.repo.store}: record ${id} not found`);
    const next = { ...prev, ...patch, id, createdAt: prev.createdAt } as T;
    if (sameData(prev, next)) return { record: prev, undo: this.handle(0, async () => false) };
    const version: EntityVersion = { at: new Date(this.clock.now()).toISOString(), data: stripMeta(prev) };
    next.history = [version, ...(prev.history ?? [])]; // every earlier version is kept: nothing is pruned automatically
    const record = await this.repo.put(next);
    this.changed();
    const undo = this.handle(this.clock.now() + this.undoMs, async () => {
      await this.repo.put(prev, { keepTimestamps: true }); // exact previous state, history and updatedAt included
      return true;
    });
    return { record, undo };
  }

  /** Soft delete: the record is hidden at once and purged for good once the undo window has passed. */
  async remove(id: string): Promise<LogResult<T>> {
    const prev = await this.repo.get(id);
    if (!prev || prev.deletedAt) throw new Error(`${this.repo.store}: record ${id} not found`);
    const at = this.clock.now();
    const record = await this.repo.put({ ...prev, deletedAt: new Date(at).toISOString() });
    this.changed();
    const timer = this.clock.setTimeout(() => { void this.purge(id, at + this.undoMs); }, this.undoMs);
    this.timers.set(id, timer);
    const undo = this.handle(at + this.undoMs, async () => {
      this.clock.clearTimeout(this.timers.get(id));
      this.timers.delete(id);
      const cur = await this.repo.get(id);
      if (!cur?.deletedAt) return false;
      await this.repo.put(prev, { keepTimestamps: true });
      return true;
    });
    return { record, undo };
  }

  private async purge(id: string, due: number) {
    this.timers.delete(id);
    const cur = await this.repo.get(id);
    if (cur?.deletedAt && this.clock.now() >= due) { await this.repo.remove(id); this.changed(); }
  }

  /** Visible (not soft-deleted) records, oldest first. Expired soft-deletes (e.g. after a reload) are purged on the way. */
  async list(date?: string): Promise<T[]> {
    const rows = date && this.hasDateIndex() ? await this.repo.byDate(date)
      : (await this.repo.all()).filter((r) => !date || (r as unknown as { date?: string }).date === date);
    const out: T[] = [];
    for (const r of rows) {
      if (!r.deletedAt) { out.push(r); continue; }
      if (this.clock.now() - Date.parse(r.deletedAt) > this.undoMs && !this.timers.has(r.id)) void this.repo.remove(r.id);
    }
    return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async get(id: string): Promise<T | undefined> {
    const r = await this.repo.get(id);
    return r && !r.deletedAt ? r : undefined;
  }

  /** Previous versions, newest first (encrypted with the record). */
  async history(id: string): Promise<EntityVersion[]> { return (await this.repo.get(id))?.history ?? []; }

  private hasDateIndex(): boolean { return ENCRYPTED_STORES[this.repo.store].dateIndex; }
}
