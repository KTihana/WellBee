import type { Entity } from './entities.ts';
import type { ChangeRec } from './change-entities.ts';
import { Repo, setChangeHook } from './repo.ts';

/**
 * Dated change history for the records that hold only their current state. `Repo.put` / `Repo.remove` call the hook below for the
 * stores in TRACKED: it compares the new record with the stored one and appends one `changes` row per changed field. Nothing is ever
 * pruned automatically. Old data stays readable: stores that existed before simply start logging from the first edit after the update.
 */
type Rec = Record<string, unknown>;
interface Track { fields?: string[]; skip?: string[]; when?: (id: string, e: Rec) => boolean; label?: (e: Rec) => string | undefined }

const prefixed = (...p: string[]) => (id: string) => p.some((x) => id === x || id.startsWith(x));
const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

export const TRACKED: Record<string, Track> = {
  settings: { skip: ['onlineOptIns'] },
  profile: { skip: ['asked', 'setupDoneAt'] },
  bodyLog: { fields: ['weightKg', 'waistCm', 'hipsCm', 'chestCm', 'armCm', 'thighCm', 'bodyFatPct'], label: (e) => str(e.date) },
  medicalHistory: { label: (e) => str(e.name) },
  checkups: { label: (e) => str(e.title) },
  treatments: { label: (e) => str(e.name) },
  supplements: { label: (e) => str(e.name) },
  goals: { label: (e) => str(e.title) ?? str(e.kind) },
  skinLog: { when: (id) => prefixed('routine:', 'extra:')(id), fields: ['ids', 'removed', 'days', 'weekdays', 'name', 'when'], label: (e) => str(e.name) ?? str(e.when) },
  hairLog: { when: (id) => prefixed('routine:', 'extra:', 'settings')(id), fields: ['ids', 'removed', 'days', 'weekdays', 'name', 'when', 'every', 'washMode', 'anchor', 'hairType', 'heat'], label: (e) => str(e.name) ?? str(e.when) ?? str(e.kind) },
};

const META = new Set(['id', 'createdAt', 'updatedAt', 'deletedAt', 'history']);
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export interface FieldChange { field: string; from?: unknown; to?: unknown }

/** Pure: the fields of `next` that differ from `prev` (`prev` undefined = a new record: every set field is a first value). */
export function diffFields(prev: Rec | undefined, next: Rec, track: Track): FieldChange[] {
  const out: FieldChange[] = [];
  const keys = track.fields ?? [...new Set([...Object.keys(prev ?? {}), ...Object.keys(next)])];
  for (const k of keys) {
    if (META.has(k) || track.skip?.includes(k)) continue;
    if (same(prev?.[k], next[k])) continue;
    out.push({ field: k, from: prev?.[k], to: next[k] });
  }
  if (prev && !prev.deletedAt !== !next.deletedAt) out.push({ field: '$deleted', from: !!prev.deletedAt, to: !!next.deletedAt });
  return out;
}

const dayOf = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const changesRepo = new Repo<ChangeRec>('changes');

/** Pure: the change rows for one save. */
export function buildChanges(store: string, prev: Rec | undefined, next: Rec, at: string, track: Track = TRACKED[store]!): Omit<ChangeRec, 'id' | 'createdAt' | 'updatedAt'>[] {
  const id = String(next.id);
  if (track.when && !track.when(id, next)) return [];
  const label = track.label?.(next) ?? track.label?.(prev ?? {});
  return diffFields(prev, next, track).map((c) => ({ store, entityId: id, field: c.field, ...(c.from !== undefined ? { from: c.from } : {}), ...(c.to !== undefined ? { to: c.to } : {}), at, day: dayOf(at), ...(label ? { label } : {}) }));
}

let lastAt = 0;
/** Strictly increasing ISO time, so two edits in the same millisecond still sort in the order they happened. */
const nextAt = (): string => { lastAt = Math.max(Date.now(), lastAt + 1); return new Date(lastAt).toISOString(); };

async function hook(store: string, prev: Entity | undefined, next: Entity | undefined): Promise<void> {
  const track = TRACKED[store];
  if (!track) return;
  if (store === 'settings' && (next ?? prev)?.id === 'restart:at') return; // the Restart marker is bookkeeping, not a change of hers
  const at = nextAt();
  const rows = next
    ? buildChanges(store, prev as Rec | undefined, next as unknown as Rec, at)
    : prev && !prev.deletedAt && (!track.when || track.when(prev.id, prev as unknown as Rec)) ? [{ store, entityId: prev.id, field: '$deleted', from: false, to: true, at, day: dayOf(at), ...(track.label?.(prev as unknown as Rec) ? { label: track.label(prev as unknown as Rec) } : {}) }] : [];
  for (const r of rows) await changesRepo.put(r as never);
}
setChangeHook(hook);

/** All logged changes, oldest first; optionally of one record. */
export async function listChanges(store?: string, entityId?: string): Promise<ChangeRec[]> {
  const all = await changesRepo.all();
  return all.filter((c) => (!store || c.store === store) && (!entityId || c.entityId === entityId)).sort((a, b) => a.at.localeCompare(b.at) || a.createdAt.localeCompare(b.createdAt));
}

/** Every reading of one field over time (weight: all of them, same-day ones too), oldest first. */
export async function fieldHistory(store: string, entityId: string, field: string): Promise<{ at: string; day: string; value: unknown }[]> {
  return (await listChanges(store, entityId)).filter((c) => c.field === field).map((c) => ({ at: c.at, day: c.day, value: c.to }));
}
