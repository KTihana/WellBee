import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import type { Routine, RoutineStep } from '../../lib/db/entities.ts';
import { newId } from '../../lib/db/ids.ts';
import { useLog } from '../../lib/log';
import { createRoutine, putOnCalendar, takeOffCalendar, useRoutines } from '../calendar/routines.ts';
import { useSleepWindow } from './hooks.ts';
import './strings.ts';

/** The breathing step's marker: it opens Calm (and tells us which routine is the wind-down). */
export const CALM_REF = 'calm:breathing';

type Draft = Omit<Routine, 'id' | 'createdAt' | 'updatedAt'>;

/** A WellBee suggestion (source 'wellbee'); it goes on the calendar when she taps "Add to calendar". */
export function windDownDraft(time: string, opts: { skincare?: Routine; supplements?: boolean }): Draft {
  const t = (k: string) => i18n.t(`sleep.wd.${k}`);
  const step = (s: Partial<RoutineStep> & { title: string }): RoutineStep => ({ id: newId(), ...s });
  return {
    kind: 'custom', name: t('name'), source: 'wellbee', defaultTime: time, defaultDurationMin: 30, defaultRepeat: { kind: 'everyNDays', interval: 1 },
    steps: [
      step({ title: t('lights') }),
      ...(opts.skincare ? [step({ title: opts.skincare.name || t('skincare'), detail: opts.skincare.name })] : []),
      ...(opts.supplements ? [step({ title: t('supplements') })] : []),
      step({ title: t('breathing'), durationSec: 180, exerciseRef: CALM_REF }),
    ],
  };
}
export const isWindDown = (r: Routine): boolean => r.source === 'wellbee' && r.steps.some((s) => s.exerciseRef === CALM_REF);

/** Is there anything for the evening supplements step? A supplement routine or a stack item taken in the evening / at bed. */
function useHasEveningSupplements(routines: Routine[]): { has: boolean; ready: boolean } {
  const { items, loading } = useLog('supplements');
  const stack = items.some((s) => !s.ranOutAt && s.timesOfDay.some((x) => x === 'evening' || x === 'bed'));
  return { has: stack || routines.some((r) => r.kind === 'supplement' && (!r.defaultTime || r.defaultTime >= '17:00' || r.period === 'pm')), ready: !loading };
}

/** The wind-down suggestion for the Sleep page and the Routines list. `routine` = one already created from it; `onCalendar` = scheduled. */
export function useWindDown() {
  const { i18n: i } = useTranslation();
  const { window: win } = useSleepWindow();
  const { routines, onCalendar, loading } = useRoutines();
  const { has: supplements, ready: suppReady } = useHasEveningSupplements(routines);
  const time = win.windDown.time;
  const skincare = routines.find((r) => r.kind === 'skincare' && r.period === 'pm');
  const draft = useMemo(() => windDownDraft(time, { skincare, supplements }), [time, skincare, supplements, i.language]);
  const routine = routines.find(isWindDown);
  const item = routine ? onCalendar.get(routine.id) : undefined;
  /** "Add to calendar": create the routine (if needed) and put it on the calendar. */
  const use = async () => {
    if (routine) { await putOnCalendar(routine); return; }
    await createRoutine(draft, { putOnCalendar: true });
  };
  /** The one button: add to the calendar, or (when it is on) take it off in place. The routine stays, so adding again is one tap. */
  const toggle = async () => { if (item) await takeOffCalendar(item); else await use(); };
  return { draft, routine, item, use, toggle, time, loading: loading || !suppReady };
}
