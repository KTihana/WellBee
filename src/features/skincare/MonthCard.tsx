import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { NIGHTS } from '../../lib/skin/catalog.ts';
import { monthGrid, weekOf } from '../../lib/skin/tracker.ts';
import { dowText } from '../routine/dates.ts';
import type { Skin } from './hooks.ts';
import { useTicks } from './hooks.ts';
import { NightGlyph } from './NightGlyph.tsx';
import './strings.ts';
import './nightStrings.ts';

/** The month plan (More > Month plan): the grid with a glyph on retinoid / acid nights and the done days. Tap a day for its steps. No counters. */
export function MonthCard({ skin, onDay }: { skin: Skin; onDay: (d: DateKey) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const week = weekOf(skin.today);
  const grid = monthGrid(skin.today);
  const first = grid.cells.find((c): c is DateKey => !!c)!;
  const plan = skin.nights(first, grid.days);
  const ticks = useTicks(first, grid.cells[grid.cells.length - 1]!);
  const kinds = NIGHTS.filter((n) => n !== 'C' && plan.some((x) => x.night === n));
  const anyDone = grid.cells.some((d) => d !== null && (ticks.pm.has(d) || ticks.am.has(d)));
  const anyEdited = grid.cells.some((d) => d !== null && skin.edited.has(d));
  const month = new Date(`${skin.today}T12:00:00`).toLocaleDateString(lang === 'hr' ? 'hr-HR' : 'en-GB', { month: 'long' });
  return (
    <Card className="skin-sched ui-stack" data-testid="skin-sched" data-card="skin-sched">
      <div className="skin-month" data-testid="skin-month">
        <div className="skin-month__head"><span className="skin-month__name">{month}</span></div>
        <div className="skin-grid skin-grid--dow" aria-hidden="true">{week.map((d) => <span key={d} className="skin-grid__dow">{dowText(d, lang, 'narrow')}</span>)}</div>
        <div className="skin-grid">
          {grid.cells.map((d, i) => {
            if (d === null) return <span key={`b${i}`} className="skin-cell skin-cell--blank" aria-hidden="true" />;
            const night = plan.find((n) => n.date === d)?.night ?? 'C';
            const done = ticks.pm.has(d);
            const am = ticks.am.has(d);
            return (
              <button key={d} type="button" className="skin-cell" data-testid="skin-cell" data-date={d} data-night={night} data-done={done || undefined} data-am={am || undefined} data-edited={skin.edited.has(d) || undefined} data-today={d === skin.today || undefined}
                aria-label={`${t('skin.sched.monthOpen', { day: `${dowText(d, lang, 'long')} ${Number(d.slice(8))}` })}${am ? `, ${t('skin.routines.am')} ${t('skin.sched.done')}` : ''}${done ? `, ${t('skin.routines.pm')} ${t('skin.sched.done')}` : ''}`} onClick={() => onDay(d)}>
                <span className="skin-cell__n">{Number(d.slice(8))}</span>
                <span className="skin-cell__marks">{skin.edited.has(d) && <span className="skin-cell__ov" aria-hidden="true" />}<NightGlyph night={night} /></span>
              </button>
            );
          })}
        </div>
        {(kinds.length > 0 || anyDone || anyEdited) && <ul className="skin-legend" data-testid="skin-legend">{kinds.map((n) => <li key={n}><NightGlyph night={n} size={12} />{t(`skin.tag.${n}`)}</li>)}{anyDone && <li><span className="skin-legend__done" aria-hidden="true" />{t('skin.legend.done')}</li>}{anyEdited && <li><span className="skin-cell__ov" aria-hidden="true" />{t('skin.legend.edited')}</li>}</ul>}
      </div>
    </Card>
  );
}
