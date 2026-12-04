import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Disclosure } from '../../components/ui';
import { personalRecords } from '../../lib/fitness/stats.ts';
import { exLabel } from './names.ts';
import type { FitnessData } from './hooks.ts';
import './strings.ts';

/** "Personal records": your heaviest set per exercise. The top three, See all for the rest. */
export function RecordsCard({ data }: { data: FitnessData }) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language === 'hr' ? 'hr-HR' : 'en-GB';
  const all = useMemo(() => personalRecords(data.workouts), [data.workouts]);
  const [open, setOpen] = useState(false);
  const list = open ? all : all.slice(0, 3);
  return (
    <Card className="ui-stack fit-card" data-testid="fit-records">
      <h2 className="fit-title">{t('fit.records.title')}</h2>
      {all.length === 0 ? <p className="ui-muted">{t('fit.records.empty')}</p> : (
        <ul className="fit-rows">
          {list.map((r) => (
            <li key={r.key} className="fit-row" data-testid="fit-record">
              <span className="fit-row__text"><span className="fit-row__name">{exLabel(r.name)}</span><span className="ui-muted">{new Date(`${r.date}T12:00:00`).toLocaleDateString(loc, { day: 'numeric', month: 'short' })}</span></span>
              <span className="fit-row__value">{t('fit.records.value', { kg: r.kg.toLocaleString(loc), reps: r.reps })}</span>
            </li>
          ))}
        </ul>
      )}
      {all.length > 3 && <Disclosure open={open} onToggle={() => setOpen(!open)} testId="fit-records-all">{open ? t('fit.records.less') : t('fit.records.all')}</Disclosure>}
    </Card>
  );
}
