import { useTranslation } from 'react-i18next';
import { Droplet } from 'lucide-react';
import { Card } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import type { PlannedDay } from '../../lib/hair/schedule.ts';
import { monthGrid, weekOf } from '../../lib/skin/tracker.ts';
import { dowText } from '../routine/dates.ts';
import { useTicks, type Hair } from './hooks.ts';
import './strings.ts';

/** The planned care of one day as words: Wash, Mask, Oil / Light care, Scalp care / Rest. */
export function planWords(d: PlannedDay, scalp: boolean, t: (k: string) => string): string {
  if (d.kind === 'wash') return [t('hair.plan.wash'), d.mask && t('hair.plan.mask'), d.oil && t('hair.plan.oil')].filter(Boolean).join(' · ');
  if (d.kind === 'light') return [t('hair.plan.light'), scalp && t('hair.plan.scalp')].filter(Boolean).join(' · ');
  return t('hair.plan.rest');
}

/** The month plan (More > Month plan): the grid with a drop on wash days and the done days filled. Tap a day for its steps. No counters. */
export function MonthCard({ hair, onDay }: { hair: Hair; onDay: (d: DateKey) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const week = weekOf(hair.today);
  const grid = monthGrid(hair.today);
  const first = grid.cells.find((c): c is DateKey => !!c)!;
  const plan = hair.days(first, grid.days);
  const ticks = useTicks(first, grid.cells[grid.cells.length - 1]!);
  const month = new Date(`${hair.today}T12:00:00`).toLocaleDateString(lang === 'hr' ? 'hr-HR' : 'en-GB', { month: 'long' });
  return (
    <Card className="hair-sched ui-stack" data-testid="hair-sched" data-card="hair-sched">
      <div className="hair-month" data-testid="hair-month">
        <div className="hair-month__head"><span className="hair-month__name">{month}</span></div>
        <div className="hair-grid hair-grid--dow" aria-hidden="true">{week.map((d) => <span key={d} className="hair-grid__dow">{dowText(d, lang, 'narrow')}</span>)}</div>
        <div className="hair-grid">
          {grid.cells.map((d, i) => {
            if (d === null) return <span key={`b${i}`} className="hair-cell hair-cell--blank" aria-hidden="true" />;
            const p = plan.find((x) => x.date === d);
            const done = ticks.has(d);
            return (
              <button key={d} type="button" className="hair-cell" data-testid="hair-cell" data-date={d} data-kind={p?.kind} data-done={done || undefined} data-today={d === hair.today || undefined}
                aria-label={`${t('hair.sched.monthOpen', { day: `${dowText(d, lang, 'long')} ${Number(d.slice(8))}` })}${p?.kind === 'wash' ? `, ${t('hair.sched.wash')}` : ''}${done ? `, ${t('hair.sched.done')}` : ''}`} onClick={() => onDay(d)}>
                <span className="hair-cell__n">{Number(d.slice(8))}</span>
                <span className="hair-cell__marks">{p?.kind === 'wash' && <Droplet className="nav-icon hair-cell__drop" aria-hidden="true" />}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
