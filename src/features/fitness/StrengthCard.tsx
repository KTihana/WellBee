import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Card, Chip } from '../../components/ui';
import { bestLoad, strengthSeries, trackedExercises } from '../../lib/fitness/stats.ts';
import { addDays } from '../../lib/recurrence.ts';
import type { FitnessData } from './hooks.ts';
import { exLabel } from './names.ts';
import { LineChart } from './LineChart.tsx';
import './strings.ts';

const RANGES = [['1M', 30], ['3M', 90], ['1Y', 365]] as const;

/** "Strength": exercise chips, a line of your heaviest set per day, 1M / 3M / 1Y. The header says which exercise and its best. */
export function StrengthCard({ data }: { data: FitnessData }) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language === 'hr' ? 'hr-HR' : 'en-GB';
  const tracked = useMemo(() => trackedExercises(data.workouts), [data.workouts]);
  const [pick, setPick] = useState<string | null>(null);
  const [range, setRange] = useState<(typeof RANGES)[number]>(RANGES[1]);
  const [more, setMore] = useState(false);
  const key = pick && tracked.some((x) => x.key === pick) ? pick : tracked[0]?.key;
  const sel = tracked.find((x) => x.key === key);
  const from = addDays(data.today, -range[1]);
  const series = useMemo(() => (key ? strengthSeries(data.workouts, key, from) : []), [data.workouts, key, from]);
  const best = bestLoad(strengthSeries(data.workouts, key ?? ''));
  const shown = more ? tracked : tracked.slice(0, 3);
  const d = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(loc, { day: 'numeric', month: 'short' });
  return (
    <Card className="ui-stack fit-card" data-testid="fit-strength">
      <div className="fit-head">
        <h2 className="fit-title">{t('fit.strength.title')}</h2>
        {sel && best && <span className="fit-head__value" data-testid="fit-best">{t('fit.strength.best', { name: exLabel(sel.name), kg: best.kg.toLocaleString(loc) })}</span>}
      </div>
      {tracked.length === 0 ? <p className="ui-muted" data-testid="fit-strength-empty">{t('fit.strength.empty')}</p> : (
        <>
          <div className="ui-chips" role="group" aria-label={t('fit.strength.title')}>
            {shown.map((x) => <Chip key={x.key} active={x.key === key} onClick={() => setPick(x.key)} data-testid="fit-ex-chip">{exLabel(x.name)}</Chip>)}
            {tracked.length > 3 && !more && <Chip onClick={() => setMore(true)} data-testid="fit-ex-more"><Plus className="fit-chip__icon" aria-hidden="true" />{t('fit.strength.add')}</Chip>}
          </div>
          {series.length > 0
            ? <LineChart testId="fit-strength-chart" dots="pr" points={series.map((p) => ({ date: p.date, value: p.kg }))} from={series.length === 1 ? series[0].date : from} to={data.today} unit="kg" label={t('fit.strength.title')} locale={loc} fromLabel={d(series.length === 1 ? series[0].date : from)} toLabel={t('fit.today')} decimals={0} />
            : <p className="ui-muted">{t('fit.strength.none')}</p>}
          <div className="ui-chips" role="group" aria-label={t('fit.strength.range')}>
            {RANGES.map((r) => <Chip key={r[0]} active={r[0] === range[0]} onClick={() => setRange(r)} data-testid={`fit-range-${r[0]}`}>{t(`fit.strength.r${r[0]}`)}</Chip>)}
          </div>
        </>
      )}
    </Card>
  );
}
