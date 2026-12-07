import { useTranslation } from 'react-i18next';
import { Droplet } from 'lucide-react';
import { Button, CloseButton } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { normalFeel } from '../../lib/skin/tracker.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { dowText } from '../routine/dates.ts';
import { FaceCheck } from '../routine/ProgressCard.tsx';
import { StepList } from '../routine/TodayCard.tsx';
import { setFeel, setScalp, tapStep, washOn } from './actions.ts';
import { ScalpRow } from './ScalpRow.tsx';
import { hairDayRows } from './dayRows.ts';
import { AlsoRow } from '../routine/AlsoRow.tsx';
import { HeatNote } from './HeatNote.tsx';
import { useTicks, type Hair } from './hooks.ts';
import './strings.ts';

/**
 * One day in a sheet (opened from Plan or Progress): the planned steps as tick rows (past days can be ticked or unticked afterwards), the check-in faces,
 * and "Wash on this day" to move the wash days.
 */
export function DaySheet({ hair, date, onClose }: { hair: Hair; date: DateKey | null; onClose: () => void }) {
  return (
    <Sheet open={!!date} onClose={onClose} labelledBy="hair-day-title">
      {date && <Body hair={hair} date={date} onClose={onClose} />}
    </Sheet>
  );
}

function Body({ hair, date, onClose }: { hair: Hair; date: DateKey; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const done = useTicks(date, date).has(date);
  const title = `${dowText(date, i18n.language, 'long')} ${new Date(`${date}T12:00:00`).toLocaleDateString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { day: 'numeric', month: 'long' })}`;
  const { day, rows, also, everyId, ticked, skipped, snap } = hairDayRows(hair, date, done, t);
  const rest = day.kind === 'rest';
  const isWash = day.kind === 'wash' || (hair.free && hair.washes.includes(date));
  return (
    <div className="sheet__body hair-dayview" data-testid="hair-dayview" data-date={date} data-kind={day.kind}>
      <div className="sheet__head">
        <h2 id="hair-day-title" className="ui-card__title" data-testid="hair-day-title">{title}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <section className="hair-dayblock">
        <h3 className="hair-routine__name">{isWash ? t(day.mask ? 'hair.hero.mask' : 'hair.kind.wash') : rest ? t('hair.kind.rest') : t('hair.kind.light')}</h3>
        <StepList prefix="hair-day" steps={rows} ticked={ticked} skipped={skipped} onToggle={(id) => void tapStep(date, everyId, id, snap)} />
        <AlsoRow prefix="hair-day" items={also} ticked={ticked} onToggle={(id) => { void tapStep(date, everyId, id, snap); if (id === 'also:wash' && !ticked.has(id) && date === hair.today) void washOn(date); }} />
      </section>
      <section className="hair-dayblock">
        <h3 className="hair-routine__name">{t('hair.scalp.title')}</h3>
        <ScalpRow cur={hair.scalps[date]} onPick={(s) => void setScalp(date, s)} />
      </section>
      <section className="hair-dayblock">
        <h3 className="hair-routine__name">{t('hair.check.title')}</h3>
        <FaceCheck prefix="hair-day" label={t('hair.check.title')} cur={normalFeel(hair.feels[date])} onPick={(k) => void setFeel(date, k)} />
      </section>
      {hair.heatWarn && day.kind === 'wash' && <HeatNote />}
      {day.kind !== 'wash' && date >= hair.today && (
        <Button onClick={() => { onClose(); void washOn(date); }} data-testid="hair-wash-here"><Droplet className="nav-icon" aria-hidden="true" />{t('hair.edit.washHere')}</Button>
      )}
    </div>
  );
}
