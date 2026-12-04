/**
 * Live session drafts: one encrypted kv row holds every unfinished session (one per occurrence), saved shortly after each change
 * and restored on reopen, so a reload or a discarded background tab never loses a workout. Timers survive because they are timestamps.
 */
import { repos } from '../../lib/db/repos.ts';
import { logService } from '../../lib/log';
import { finishSession, useLive, type Session } from './session.ts';

const ROW = 'live-drafts';
/** A draft older than this is no longer resumed: what was done in it is saved as a (partial) workout instead. Nothing is thrown away. */
const MAX_AGE_MS = 3 * 864e5;
type Draft = Omit<Session, 'history' | 'finished'>;

let ready: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

const unfinished = (): Draft[] => Object.values(useLive.getState().sessions).filter((s) => !s.finished).map(({ history: _h, finished: _f, ...d }) => { void _h; void _f; return d; });

/** Write the drafts now (also removes the row when none are left). Never throws. */
export async function flushDrafts(): Promise<void> {
  clearTimeout(timer); timer = undefined;
  try {
    const drafts = unfinished();
    if (drafts.length) await repos.kv.put({ id: ROW, value: JSON.stringify(drafts) });
    else await repos.kv.remove(ROW);
  } catch { /* locked or no storage: the in-memory session still works */ }
}

/** Put saved drafts back (once; does not overwrite a session already in memory). Safe to call from anywhere, any number of times. */
export function restoreDrafts(): Promise<void> {
  ready ??= (async () => {
    try {
      const row = await repos.kv.get(ROW);
      const all = row ? (JSON.parse(row.value) as Draft[]) : [];
      const drafts = all.filter((d) => Date.now() - d.startedAt < MAX_AGE_MS);
      const stale = all.filter((d) => Date.now() - d.startedAt >= MAX_AGE_MS);
      if (drafts.length) {
        const history = await logService('workouts').list();
        for (const d of drafts) if (!useLive.getState().sessions[d.key]) useLive.getState().put({ ...d, history });
      }
      if (stale.length) {
        // the sets she ticked are kept as a saved workout (nothing ticked = nothing to keep); the draft row is then rewritten without them
        for (const d of stale) await finishSession({ ...d, history: [] } as Session, d.startedAt + 60_000);
        await flushDrafts();
      }
    } catch { ready = null; return; } // locked: try again later
    useLive.subscribe(() => { clearTimeout(timer); timer = setTimeout(() => { void flushDrafts(); }, 400); });
  })();
  return ready;
}

/** Test helper: forget that drafts were restored (a fresh "page load"). */
export function resetDraftsForTest(): void { ready = null; clearTimeout(timer); }
