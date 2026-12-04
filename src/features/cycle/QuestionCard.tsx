import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { FlowCramps } from './FlowCramps.tsx';
import { questionDue } from './questionDue.ts';
import { useCycle } from './store.ts';
import './strings.ts';

/** Cycle › Today question: flow and cramps for today. Only on period days and the 2 days before the predicted start, so it is not there all month. */
export function QuestionCard() {
  const { t } = useTranslation();
  const { today, status, paused } = useCycle();
  if (!questionDue(status, paused)) return null;
  return (
    <Card className="cycle-question daylog" data-testid="cycle-question">
      <div className="ui-card__title">{t('cycle.question.title')}</div>
      <FlowCramps date={today} />
    </Card>
  );
}
