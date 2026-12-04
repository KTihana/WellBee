import i18n from '../../i18n';
import type { Equipment, Routine } from '../../lib/db/entities.ts';
import { newId } from '../../lib/db/ids.ts';
import { logService } from '../../lib/log';
import type { DnaFitness } from '../../lib/fitness/plan.ts';
import { starterRoutines } from '../../lib/fitness/starter.ts';
import { itemFromRoutine } from '../../lib/routines.ts';
import { dayKey } from '../water/water.ts';
import { isFitnessRoutine } from './hooks.ts';
import { useFitPrefs } from './prefs.ts';
import { waitForFirstSync } from '../../lib/sync/engine.ts';
import './strings.ts';

let running: Promise<void> | null = null;

/** Old names from the plan generator become the plain ones; only routines the app itself made (source 'wellbee'). */
const OLD_NAMES: Record<string, string> = { 'Zone 2 walk': 'fit.names.easy', 'Hod u zoni 2': 'fit.names.easy' };

/**
 * First time Fitness opens: ready routines (Leg day, Full body, Knee-safe lower body, a walk) picked from DNA and defaults, with a suggested week on the Calendar.
 * No questions. Nothing is made when fitness routines already exist (an older plan or her own); those are only tidied. Runs once per device, idempotent.
 */
export function seedFitness(o: { have?: Equipment[] | null; place?: 'home' | 'gym'; dna: DnaFitness | null; pregnant: boolean }): Promise<void> {
  running ??= (async () => {
    try {
      await waitForFirstSync(); // a device that just joined gets the group's routines first, so starters are not made twice
      const existing = (await logService('routines').list()).filter(isFitnessRoutine);
      if (existing.length) {
        for (const r of existing) { const k = OLD_NAMES[r.name]; if (k && r.source === 'wellbee') await logService('routines').update(r.id, { name: i18n.t(k) }); }
      } else {
        const t = i18n.t.bind(i18n);
        const list = starterRoutines({
          lang: i18n.language, names: { leg: t('fit.names.leg'), full: t('fit.names.full'), knee: t('fit.names.knee'), incline: t('fit.names.incline'), easy: t('fit.names.easy') },
          have: o.have, place: o.place, dna: o.dna, pregnant: o.pregnant, newId,
        });
        const today = dayKey();
        for (const s of list) {
          // Stable ids per starter: two devices that both seed (one before it paired) write the SAME records, so sync merges them into one set instead of two.
          // Seeded, not created: skipped when the group ever had it (her edit or delete stays), and ranked below any real edit (docs/sync.md "Seeds").
          const made = (await logService('routines').seed({ ...s.routine, id: `starter-${s.key}` })) as Routine | null;
          if (made && s.days.length) await logService('calendarItems').seed({ ...itemFromRoutine(made, today), id: `starter-${s.key}-week` });
        }
      }
      useFitPrefs.getState().markSeeded();
    } catch { running = null; /* locked or no storage: try again next time */ }
  })();
  return running;
}
