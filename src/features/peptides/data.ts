import { useMemo } from 'react';
import type { CalendarItem, DateKey } from '../../lib/db/entities.ts';
import type { CheckRec, DoseRec, PeptideRec, VialRec } from '../../lib/db/peptide-entities.ts';
import { useLog } from '../../lib/log';
import { dosesInPlan, dosesOf, nextDose, plannedMg, type NextDose } from '../../lib/peptides.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow.ts';
import { scheduleId } from './schedule.ts';

export interface Peptides {
  loading: boolean; today: DateKey;
  peptides: PeptideRec[]; vials: VialRec[]; doses: DoseRec[]; checks: CheckRec[];
  /** the weekly calendar item of a peptide, when it is on (not archived) */
  item: (p: PeptideRec) => CalendarItem | undefined;
  /** next dose of a peptide */
  next: (p: PeptideRec) => NextDose | null;
  /** the planned mg of the next dose when she follows the trial step-up */
  planned: (p: PeptideRec) => number | undefined;
}
const alive = <T extends { deletedAt?: unknown }>(l: readonly T[]) => l.filter((x) => !x.deletedAt);

/** Everything the Peptides section knows, live. */
export function usePeptides(): Peptides {
  const today = dayKeyOf(useNow());
  const setup = useLog('peptideSetup'), log = useLog('peptideLog'), cal = useLog('calendarItems');
  const peptides = useMemo(() => alive(setup.items).filter((x): x is PeptideRec => x.kind === 'peptide' && !x.stoppedOn), [setup.items]);
  const vials = useMemo(() => alive(setup.items).filter((x): x is VialRec => x.kind === 'vial'), [setup.items]);
  const doses = useMemo(() => dosesOf(log.items.filter((x): x is DoseRec => x.kind === 'dose')), [log.items]);
  const checks = useMemo(() => alive(log.items).filter((x): x is CheckRec => x.kind === 'check'), [log.items]);
  const items = cal.items;
  const item = (p: PeptideRec) => { const i = items.find((x) => x.id === scheduleId(p.id)); return i && !i.deletedAt && !i.archived ? i : undefined; };
  const next = (p: PeptideRec) => {
    const it = item(p);
    const wd = it && it.recurrence.kind === 'weekdays' ? it.recurrence.days[0] : undefined;
    return nextDose(dosesOf(doses, p.id)[0]?.date, wd, today);
  };
  const planned = (p: PeptideRec) => (p.plan ? plannedMg(p.plan, dosesInPlan(p.plan, doses, p.id)) : undefined);
  return { planned, loading: setup.loading || log.loading, today, peptides, vials, doses, checks, item, next };
}
