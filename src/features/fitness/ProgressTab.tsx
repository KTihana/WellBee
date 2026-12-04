import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, SortableStack } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { dayKey } from '../water/water.ts';
import {
  AddSheet,
  ChartSheet,
  METRICS,
  MeasureRow,
  useMeasures,
  type Metric,
} from './BodyTab.tsx';
import type { FitnessData } from './hooks.ts';
import { PhotosCard } from './PhotosTab.tsx';
import { RecordsCard } from './RecordsCard.tsx';
import { StrengthCard } from './StrengthCard.tsx';
import { RecentCard, StreakCard } from './WeekCard.tsx';
import './strings.ts';

interface ProgressTabProps {
  data: FitnessData;
  day?: string;
}

/**
 * Progress tab of Fitness: all measurements (weight, waist, thighs, hips, chest, arms, body fat)
 * in one unified place alongside workouts and progress photos, with interactive graphs and daily logging.
 */
export function ProgressTab({ data, day }: ProgressTabProps) {
  const { t } = useTranslation();
  const { series, loading } = useMeasures();
  const [openAdd, setOpenAdd] = useState(false);
  const [viewMetric, setViewMetric] = useState<Metric['key'] | null>(null);

  const targetDay = day ?? dayKey();
  const lastMeasures = useMemo(() => {
    const o: Record<string, number> = {};
    for (const m of METRICS) {
      const p = series[m.key]?.at(-1);
      if (p) o[m.key] = p.value;
    }
    return o;
  }, [series]);

  if (loading) return null;

  const measureRows = METRICS.map((m) => {
    const pts = series[m.key] ?? [];
    return (
      <MeasureRow
        key={m.key}
        m={m}
        pts={pts}
        onOpen={() => setViewMetric(m.key)}
        flat
      />
    );
  });

  const measurementsCard = (
    <div className="ui-card ui-stack fit-card" data-testid="fit-measurements-card">
      <div className="fit-head">
        <h3 className="ui-card__title fit-title">{t('fit.body.all')}</h3>
        <Button
          size="sm"
          variant="primary"
          onClick={() => setOpenAdd(true)}
          data-testid="progress-add-measures"
        >
          <Plus className="nav-icon" aria-hidden="true" />
          {t('fit.body.add')}
        </Button>
      </div>
      <div className="fit-mlist">
        {measureRows}
      </div>
    </div>
  );

  return (
    <>
      <SortableStack
        pageId="fitness.progress"
        className="fit-cols"
        items={[
          { id: 'measurements', node: measurementsCard },
          { id: 'streak', node: <StreakCard data={data} /> },
          { id: 'strength', node: <StrengthCard data={data} /> },
          { id: 'records', node: <RecordsCard data={data} /> },
          { id: 'recent', node: <RecentCard data={data} /> },
          { id: 'photos', node: <PhotosCard day={targetDay} /> },
        ]}
      />

      <Sheet
        open={!!viewMetric}
        onClose={() => setViewMetric(null)}
        labelledBy="body-chart-title"
      >
        {viewMetric && (
          <ChartSheet
            m={METRICS.find((m) => m.key === viewMetric)!}
            pts={series[viewMetric] ?? []}
            today={targetDay}
            onClose={() => setViewMetric(null)}
          />
        )}
      </Sheet>

      <Sheet
        open={openAdd}
        onClose={() => setOpenAdd(false)}
        labelledBy="body-add-title"
      >
        {openAdd && (
          <AddSheet
            onClose={() => setOpenAdd(false)}
            last={lastMeasures}
            today={targetDay}
          />
        )}
      </Sheet>
    </>
  );
}
