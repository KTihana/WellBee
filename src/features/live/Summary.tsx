import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { trimNum } from '../../lib/live.ts';
import { liftsUp } from '../../lib/fitness/progress.ts';
import './coachStrings.ts';
import type { Session } from './session.ts';
import { routineLabel } from '../fitness/names.ts';

/** After Finish: a warm summary. Finishing early is fine ("3 of 4 done"); nothing done = nothing saved, no guilt. */
export function Summary({ s, onDone }: { s: Session; onDone: () => void }) {
  const { t } = useTranslation();
  const f = s.finished!; const sm = f.summary;
  const none = sm.setsDone === 0; const all = sm.setsDone === sm.setsTotal;
  const workout = s.mode === 'workout';
  const up = workout && !none ? liftsUp(s.exercises, s.history, s.date) : 0;
  const stats = workout
    ? [[t('live.statSets'), `${sm.setsDone}/${sm.setsTotal}`], [t('live.statVolume'), sm.volumeKg ? `${trimNum(sm.volumeKg)} ${t('live.kg')}` : '–'], [t('live.statTime'), t('live.min', { n: sm.durationMin })]]
    : [[t('live.statSets'), `${sm.setsDone}/${sm.setsTotal}`], [t('live.statTime'), t('live.min', { n: sm.durationMin })]];
  return (
    <>
      <Card variant="hero" className="live-sum" data-testid="live-summary">
        <span className="live-sum__mark" aria-hidden="true"><Check /></span>
        <h1 className="live-sum__title">{none ? t('live.summaryNone') : all ? t('live.summaryTitle') : t('live.summaryPart', { done: sm.setsDone, total: sm.setsTotal })}</h1>
        {!none && <p className="live-sum__sub">{routineLabel(s.routineId, s.title)}</p>}
        {up > 0 && <p className="live-sum__sub live-sum__up" data-testid="live-lifts-up">{t('live.liftsUp', { count: up })}</p>}
      </Card>
      {!none && (
        <Card className="live-stats">
          {stats.map(([k, v]) => <div key={k} className="live-stat"><span className="ui-muted">{k}</span><strong data-testid="live-stat">{v}</strong></div>)}
        </Card>
      )}
      <Button variant="primary" className="live-big" onClick={onDone} data-testid="live-done">{t('live.done')}</Button>
    </>
  );
}
