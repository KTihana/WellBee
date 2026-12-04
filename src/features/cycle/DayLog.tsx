import { useTranslation } from 'react-i18next';
import { Chip } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { toggleSymptom } from './actions.ts';
import { FlowCramps } from './FlowCramps.tsx';
import { useCycle } from './store.ts';
import { SYMPTOMS } from './symptoms.ts';
import './strings.ts';

/**
 * The daily log for one day: flow and cramps (FlowCramps) and symptom chips that toggle.
 * Everything saves on tap and everything is optional. Used on Today during the period and in the Cycle page's day sheet.
 */
export function DayLog({ date }: { date: DateKey }) {
  const { t } = useTranslation();
  const { days } = useCycle();
  const day = days.find((d) => d.date === date);
  return (
    <div className="daylog" data-testid="daylog">
      <FlowCramps date={date} />
      <div className="daylog__group">
        <div className="daylog__label">{t('cycle.log.symptoms')}</div>
        <div className="ui-chips" role="group" aria-label={t('cycle.log.symptoms')}>
          {SYMPTOMS.filter((k) => k !== 'cramps').map((k) => (
            <Chip key={k} active={!!day?.symptoms.includes(k)} onClick={() => void toggleSymptom(date, k)} data-testid={`symptom-${k}`}>{t(`cycle.symptom.${k}`)}</Chip>
          ))}
        </div>
      </div>
    </div>
  );
}
