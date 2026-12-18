import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { Card, CloseButton, RemoveButton } from '../../components/ui';
import type { Workout } from '../../lib/db/entities.ts';
import { recentWorkouts, weekStreaks } from '../../lib/fitness/stats.ts';
import { liftsLines } from '../../lib/live.ts';
import { logRemove, logService } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import type { FitnessData } from './hooks.ts';
import './strings.ts';
import { exLabel, routineLabel } from './names.ts';

/** "Recent workouts": the last four, newest first. Tap any row to inspect logged sets or delete. */
export function RecentCard({ data }: { data: FitnessData }) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language === 'hr' ? 'hr-HR' : 'en-GB';
  const list = recentWorkouts(data.workouts, 4);
  const [open, setOpen] = useState<Workout | null>(null);
  if (!list.length) return null;
  const removeWorkout = async (w: Workout) => {
    setOpen(null);
    const same = w.routineId
      ? data.workouts.filter((x) => !x.deletedAt && x.date === w.date && x.routineId === w.routineId)
      : [w];
    for (let i = 0; i < same.length; i++) {
      if (i === 0) await logRemove('workouts', same[i].id, t('fit.recent.deleted'));
      else await logService('workouts').remove(same[i].id);
    }
  };
  return (
    <Card className="ui-stack fit-card" data-testid="fit-recent">
      <h2 className="fit-title">{t('fit.recent.title')}</h2>
      <ul className="fit-rows">
        {list.map((w) => (
          <li key={w.id} className="fit-row">
            <button type="button" className="fit-row__btn" onClick={() => setOpen(w)} data-testid="fit-recent-row">
              <span className="fit-row__text"><span className="fit-row__name">{routineLabel(w.routineId, w.title)}</span><span className="ui-muted">{new Date(`${w.date}T12:00:00`).toLocaleDateString(loc, { day: 'numeric', month: 'short' })}</span></span>
              <span className="fit-row__right">
                <span className="fit-row__value">{t('fit.recent.min', { n: w.durationMin })}</span>
                <ChevronRight className="fit-mrow__chev" aria-hidden="true" />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Sheet open={!!open} onClose={() => setOpen(null)} labelledBy="fit-recent-sheet-title">
        {open && (
          <div className="sheet__body" data-testid="fit-recent-sheet">
            <div className="sheet__head">
              <div className="fit-detail__head">
                <h2 id="fit-recent-sheet-title" className="ui-card__title">{routineLabel(open.routineId, open.title)}</h2>
                <p className="ui-muted fit-detail__sub">{new Date(`${open.date}T12:00:00`).toLocaleDateString(loc, { day: 'numeric', month: 'short' })} · {t('fit.recent.min', { n: open.durationMin })}{open.kcalBurned ? ` · ${t('fit.recent.totalKcal', { n: Math.round(open.kcalBurned) })}` : ''}</p>
              </div>
              <CloseButton onClick={() => setOpen(null)} />
            </div>
            <ul className="fit-detail">
              {liftsLines(open).map((l, idx) => (
                <li key={`${l.name}-${idx}`} className="fit-detail__row">
                  <span className="fit-detail__name">{exLabel(l.name)}</span>
                  <span className="ui-muted fit-detail__val">{l.text}</span>
                </li>
              ))}
            </ul>
            <div className="sheet__actions">
              <RemoveButton onClick={() => void removeWorkout(open)} data-testid="fit-recent-delete" />
            </div>
          </div>
        )}
      </Sheet>
    </Card>
  );
}

/** Weeks in a row with a workout. Only shown from two weeks on; the best is shown only when it beats the current one. No guilt copy. */
export function StreakCard({ data }: { data: FitnessData }) {
  const { t } = useTranslation();
  const { current, best } = weekStreaks(data.workouts, data.today);
  if (current < 2 && best < 2) return null;
  return (
    <Card className="ui-stack fit-card" data-testid="fit-streak">
      <h2 className="fit-title">{t('fit.streak.title')}</h2>
      {current >= 2 && <div className="fit-big" data-testid="fit-streak-now">{t('fit.streak.current', { count: current })}</div>}
      {best >= 2 && best > current && <div className="ui-muted" data-testid="fit-streak-best">{t('fit.streak.best', { count: best })}</div>}
    </Card>
  );
}
