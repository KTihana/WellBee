/**
 * Hybrid logical clock, one string per record version: `<wall ms, 14 digits>.<counter, 4 hex>.<device id>`.
 * Plain string comparison is the total order: wall time first, then counter, then device id (so ties are deterministic and
 * every device picks the same winner).
 */
export interface ClockState { wall: number; counter: number; }

export const MAX_COUNTER = 0xffff;
/** A remote stamp further ahead than this is a broken clock: records still merge by it, but our own clock does not follow. */
export const MAX_DRIFT_MS = 10 * 60 * 1000;
/** Wall time of seeded / default records (starter routines, migrated defaults): below every real stamp, so any real edit or delete wins. */
export const SEED_HLC_WALL = 0;
/** updatedAt given to seeded records, so a device that seeds before pairing also stamps them with wall 0 (enableTracking uses updatedAt). */
export const SEED_ISO = new Date(SEED_HLC_WALL).toISOString();

export const formatHlc = (c: ClockState, device: string): string =>
  `${String(Math.max(0, Math.floor(c.wall))).padStart(14, '0')}.${Math.min(MAX_COUNTER, Math.max(0, c.counter)).toString(16).padStart(4, '0')}.${device}`;

export function parseHlc(h: string): { wall: number; counter: number; device: string } | null {
  const m = /^(\d{14})\.([0-9a-f]{4})\.([A-Za-z0-9]+)$/.exec(h);
  return m ? { wall: Number(m[1]), counter: parseInt(m[2], 16), device: m[3] } : null;
}

/** Local event (a write): never goes backwards even if the phone clock does. */
export function tick(state: ClockState, now: number): ClockState {
  if (now > state.wall) return { wall: now, counter: 0 };
  // counter is 4 hex digits on the wire: carry into the wall clock instead of overflowing (5 digits would sort lower and fail validation)
  return state.counter >= MAX_COUNTER ? { wall: state.wall + 1, counter: 0 } : { wall: state.wall, counter: state.counter + 1 };
}

/** Receiving a remote stamp: the local clock moves past it, so later local edits always win over what was already seen. */
export function observe(state: ClockState, remote: string, now = Date.now()): ClockState {
  const r = parseHlc(remote);
  if (!r || r.wall > now + MAX_DRIFT_MS) return state;
  if (r.wall > state.wall) return { wall: r.wall, counter: r.counter };
  if (r.wall === state.wall && r.counter > state.counter) return { wall: state.wall, counter: r.counter };
  return state;
}

/** Stamp for a record that existed before sync was switched on: its own last-edit time, counter 0. */
export const hlcFromIso = (iso: string, device: string): string => {
  const t = Date.parse(iso);
  return formatHlc({ wall: Number.isFinite(t) ? t : 0, counter: 0 }, device);
};

/** Per-record last-writer-wins: the remote version replaces the local one only if its stamp is strictly greater. */
export const remoteWins = (local: string | undefined, remote: string): boolean => local === undefined || remote > local;
